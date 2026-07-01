import { supabase } from '../../db/supabase.js';
import { Post } from '../content/content.types.js';
import { contentService } from '../content/content.service.js';
import { logger } from '../../utils/logger.js';

export interface QueueEntry {
  id: string;
  post_id: string;
  position: number;
  scheduled_at: string | null;
  status: 'queued' | 'publishing' | 'published' | 'failed';
  published_at: string | null;
  instagram_media_id: string | null;
  error_message: string | null;
  retry_count: number;
  max_retries: number;
  created_at: string;
}

class QueueService {

  async addToQueue(postId: string, scheduledAt?: string): Promise<QueueEntry> {
    // Get next position
    const { data: lastEntry } = await supabase
      .from('publish_queue')
      .select('position')
      .order('position', { ascending: false })
      .limit(1)
      .single();

    const position = (lastEntry?.position || 0) + 1;

    const { data, error } = await supabase
      .from('publish_queue')
      .insert({
        post_id: postId,
        position,
        scheduled_at: scheduledAt || null,
        status: 'queued',
      })
      .select()
      .single();

    if (error) throw error;
    logger.info({ postId, position, scheduledAt }, 'Added to publish queue');
    return data as QueueEntry;
  }

  async removeFromQueue(queueId: string): Promise<void> {
    const { error } = await supabase
      .from('publish_queue')
      .delete()
      .eq('id', queueId);
    if (error) throw error;
    logger.info({ queueId }, 'Removed from publish queue');
  }

  async reschedule(queueId: string, newScheduledAt: string): Promise<void> {
    const { error } = await supabase
      .from('publish_queue')
      .update({ scheduled_at: newScheduledAt, updated_at: new Date().toISOString() })
      .eq('id', queueId);
    if (error) throw error;
    logger.info({ queueId, newScheduledAt }, 'Rescheduled');
  }

  async moveUp(queueId: string): Promise<void> {
    const { data: current } = await supabase
      .from('publish_queue')
      .select('position')
      .eq('id', queueId)
      .single();

    if (!current) return;

    const { data: prev } = await supabase
      .from('publish_queue')
      .select('id, position')
      .lt('position', current.position)
      .eq('status', 'queued')
      .order('position', { ascending: false })
      .limit(1)
      .single();

    if (!prev) return;

    // Swap positions
    await supabase.from('publish_queue').update({ position: current.position }).eq('id', prev.id);
    await supabase.from('publish_queue').update({ position: prev.position, updated_at: new Date().toISOString() }).eq('id', queueId);
  }

  async moveDown(queueId: string): Promise<void> {
    const { data: current } = await supabase
      .from('publish_queue')
      .select('position')
      .eq('id', queueId)
      .single();

    if (!current) return;

    const { data: next } = await supabase
      .from('publish_queue')
      .select('id, position')
      .gt('position', current.position)
      .eq('status', 'queued')
      .order('position', { ascending: true })
      .limit(1)
      .single();

    if (!next) return;

    await supabase.from('publish_queue').update({ position: current.position }).eq('id', next.id);
    await supabase.from('publish_queue').update({ position: next.position, updated_at: new Date().toISOString() }).eq('id', queueId);
  }

  async getQueue(): Promise<(QueueEntry & { post: Post | null })[]> {
    const { data, error } = await supabase
      .from('publish_queue')
      .select('*')
      .order('position', { ascending: true });

    if (error) throw error;

    const entries = (data || []) as QueueEntry[];

    // Attach post data
    const result: (QueueEntry & { post: Post | null })[] = [];
    for (const entry of entries) {
      const post = await contentService.getById(entry.post_id);
      result.push({ ...entry, post });
    }

    return result;
  }

  async getNextToPublish(): Promise<QueueEntry | null> {
    const now = new Date().toISOString();

    const { data, error } = await supabase
      .from('publish_queue')
      .select('*')
      .eq('status', 'queued')
      .lte('scheduled_at', now)
      .order('position', { ascending: true })
      .limit(1)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data as QueueEntry | null;
  }

  async getQueuedCount(): Promise<number> {
    const { count } = await supabase
      .from('publish_queue')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'queued');
    return count || 0;
  }

  async getUpcomingCount(): Promise<number> {
    const now = new Date().toISOString();
    const tomorrow = new Date(Date.now() + 86400000).toISOString();

    const { count } = await supabase
      .from('publish_queue')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'queued')
      .lte('scheduled_at', tomorrow);
    return count || 0;
  }

  async markPublishing(queueId: string): Promise<void> {
    await supabase
      .from('publish_queue')
      .update({ status: 'publishing', updated_at: new Date().toISOString() })
      .eq('id', queueId);
  }

  async markPublished(queueId: string, mediaId: string): Promise<void> {
    await supabase
      .from('publish_queue')
      .update({
        status: 'published',
        published_at: new Date().toISOString(),
        instagram_media_id: mediaId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', queueId);
  }

  async markFailed(queueId: string, error: string): Promise<void> {
    const { data: entry } = await supabase
      .from('publish_queue')
      .select('retry_count, max_retries')
      .eq('id', queueId)
      .single();

    const newRetryCount = (entry?.retry_count || 0) + 1;
    const exceededRetries = newRetryCount >= (entry?.max_retries || 3);

    await supabase
      .from('publish_queue')
      .update({
        status: exceededRetries ? 'failed' : 'queued',
        error_message: error,
        retry_count: newRetryCount,
        updated_at: new Date().toISOString(),
      })
      .eq('id', queueId);

    if (exceededRetries) {
      logger.warn({ queueId, retryCount: newRetryCount }, 'Max retries exceeded');
    }
  }
}

export const queueService = new QueueService();
