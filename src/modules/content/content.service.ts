import { supabase } from '../../db/supabase.js';
import { Post, CreatePostDto, UpdatePostDto, PostStatus } from './content.types.js';
import { logger } from '../../utils/logger.js';

export class ContentService {
  private knownColumns = new Set([
    'topic', 'country', 'country_code', 'country_flag', 'category', 'headline', 'description', 'body',
    'fun_fact', 'caption', 'caption_version', 'engagement_question',
    'hashtags', 'slides', 'source_name', 'source_url',
    'openai_model', 'prompt_version', 'batch_id', 'batch_index',
    'token_count', 'generation_cost_usd',
    'music_mood', 'music_genre', 'music_keywords', 'music_energy', 'music_notes', 'content_mood',
  ]);

  async create(data: CreatePostDto): Promise<Post> {
    // Strip unknown columns to survive missing migration columns
    const safeData: Record<string, any> = {};
    for (const [key, val] of Object.entries(data)) {
      if (this.knownColumns.has(key) && val !== undefined) {
        safeData[key] = val;
      }
    }

    const { data: post, error } = await supabase
      .from('posts')
      .insert({
        ...safeData,
        status: 'draft',
        generated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) {
      logger.error({ error, data: safeData }, 'Failed to create post');
      throw error;
    }
    return post as Post;
  }

  async getById(id: string): Promise<Post | null> {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('id', id)
      .is('deleted_at', null)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data as Post | null;
  }

  async update(id: string, data: UpdatePostDto): Promise<Post> {
    const { data: post, error } = await supabase
      .from('posts')
      .update(data)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return post as Post;
  }

  async softDelete(id: string): Promise<void> {
    const { error } = await supabase
      .from('posts')
      .update({ is_deleted: true, deleted_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
  }

  async restore(id: string): Promise<void> {
    const { error } = await supabase
      .from('posts')
      .update({ is_deleted: false, deleted_at: null })
      .eq('id', id);
    if (error) throw error;
  }

  async approve(id: string): Promise<Post> {
    const { data, error } = await supabase
      .from('posts')
      .update({
        status: 'approved',
        approved_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Post;
  }

  async reject(id: string, reason?: string): Promise<Post> {
    const { data, error } = await supabase
      .from('posts')
      .update({
        status: 'rejected',
        rejected_at: new Date().toISOString(),
        rejection_reason: reason,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Post;
  }

  async markRendered(id: string, imageUrls: string[]): Promise<Post> {
    const { data, error } = await supabase
      .from('posts')
      .update({
        status: 'rendered',
        rendered_at: new Date().toISOString(),
        image_urls: imageUrls,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Post;
  }

  async markScheduled(id: string, scheduledAt: string): Promise<Post> {
    const { data, error } = await supabase
      .from('posts')
      .update({
        status: 'scheduled',
        scheduled_at: scheduledAt,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Post;
  }

  async markPublished(id: string, instagramMediaId: string): Promise<Post> {
    const { data, error } = await supabase
      .from('posts')
      .update({
        status: 'published',
        published_at: new Date().toISOString(),
        instagram_media_id: instagramMediaId,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Post;
  }

  async markFailed(id: string, reason: string): Promise<Post> {
    const { data, error } = await supabase
      .from('posts')
      .update({
        status: 'failed',
        failure_reason: reason,
      })
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data as Post;
  }

  async getByStatus(status: PostStatus, limit = 50): Promise<Post[]> {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('status', status)
      .is('deleted_at', null)
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) throw error;
    return (data || []) as Post[];
  }

  async getTrash(): Promise<Post[]> {
    const { data, error } = await supabase
      .from('posts')
      .select('*')
      .eq('deleted_at', null)
      .eq('is_deleted', true)
      .order('deleted_at', { ascending: false });

    if (error) throw error;
    return (data || []) as Post[];
  }

  async getPublishedCountries(): Promise<string[]> {
    const { data, error } = await supabase
      .from('posts')
      .select('country')
      .eq('is_deleted', false)
      .not('country', 'is', null)
      .not('status', 'eq', 'rejected');

    if (error) throw error;
    return [...new Set((data || []).map((r: { country: string }) => r.country))];
  }

  async getExistingTopics(): Promise<string[]> {
    const { data, error } = await supabase
      .from('posts')
      .select('topic')
      .eq('is_deleted', false)
      .not('status', 'eq', 'rejected');

    if (error) throw error;
    return [...new Set((data || []).map((r: { topic: string }) => r.topic).filter(Boolean))];
  }

  async getExistingCategories(): Promise<string[]> {
    const balance = await this.getCategoryBalance();
    // Exclude the most common category to force rotation
    const sorted = Object.entries(balance).sort((a, b) => b[1] - a[1]);
    if (sorted.length > 0) {
      return [sorted[0][0]];
    }
    return [];
  }

  async getCategoryBalance(): Promise<Record<string, number>> {
    const { data, error } = await supabase
      .from('posts')
      .select('category')
      .eq('is_deleted', false)
      .not('status', 'eq', 'rejected');

    if (error) throw error;

    const balance: Record<string, number> = {};
    for (const row of (data || []) as { category: string }[]) {
      balance[row.category] = (balance[row.category] || 0) + 1;
    }
    return balance;
  }

  async getStats(): Promise<Record<string, number>> {
    const { data, error } = await supabase
      .from('posts')
      .select('status')
      .eq('is_deleted', false);

    if (error) throw error;

    const stats: Record<string, number> = {};
    for (const row of (data || []) as { status: string }[]) {
      stats[row.status] = (stats[row.status] || 0) + 1;
    }
    return stats;
  }

  async getTotalCost(): Promise<number> {
    const { data, error } = await supabase
      .from('posts')
      .select('generation_cost_usd')
      .eq('is_deleted', false);

    if (error) throw error;
    return (data || []).reduce(
      (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
      0
    );
  }
}

export const contentService = new ContentService();
