import { supabase } from '../../db/supabase.js';
import { logger } from '../../utils/logger.js';

type AuditAction =
  | 'generation_started'
  | 'generation_completed'
  | 'generation_failed'
  | 'qa_passed'
  | 'qa_failed'
  | 'telegram_approved'
  | 'telegram_rejected'
  | 'render_started'
  | 'render_completed'
  | 'render_failed'
  | 'caption_generated'
  | 'caption_regenerated'
  | 'hooks_regenerated'
  | 'publish_started'
  | 'publish_completed'
  | 'publish_failed'
  | 'publish_retry'
  | 'instagram_connected'
  | 'instagram_disconnected'
  | 'instagram_token_refreshed'
  | 'instagram_token_expired';

interface AuditEntry {
  post_id?: string;
  action: AuditAction;
  details?: Record<string, any>;
  error?: string;
}

class AuditService {

  private async log(entry: AuditEntry): Promise<void> {
    const { error } = await supabase
      .from('publish_logs')
      .insert({
        post_id: entry.post_id || null,
        action: entry.action,
        details: entry.details || {},
        error_message: entry.error || null,
        created_at: new Date().toISOString(),
      });

    if (error) {
      logger.error({ error, action: entry.action }, 'Audit log write failed');
    }

    // Also log to pino for immediate visibility
    if (entry.error) {
      logger.error({ action: entry.action, postId: entry.post_id, details: entry.details, error: entry.error }, 'Audit: ' + entry.action);
    } else {
      logger.info({ action: entry.action, postId: entry.post_id, details: entry.details }, 'Audit: ' + entry.action);
    }
  }

  async generationStarted(batchId: string, count: number): Promise<void> {
    await this.log({ action: 'generation_started', details: { batchId, count } });
  }

  async generationCompleted(batchId: string, postId: string, success: boolean): Promise<void> {
    await this.log({ action: success ? 'generation_completed' : 'generation_failed', post_id: postId, details: { batchId } });
  }

  async qaPassed(postId: string): Promise<void> {
    await this.log({ action: 'qa_passed', post_id: postId });
  }

  async qaFailed(postId: string, failedChecks: string[]): Promise<void> {
    await this.log({ action: 'qa_failed', post_id: postId, details: { failedChecks } });
  }

  async renderStarted(postId: string): Promise<void> {
    await this.log({ action: 'render_started', post_id: postId });
  }

  async renderCompleted(postId: string, imageCount: number): Promise<void> {
    await this.log({ action: 'render_completed', post_id: postId, details: { imageCount } });
  }

  async renderFailed(postId: string, error: string): Promise<void> {
    await this.log({ action: 'render_failed', post_id: postId, error });
  }

  async publishStarted(postId: string): Promise<void> {
    await this.log({ action: 'publish_started', post_id: postId });
  }

  async publishCompleted(postId: string, mediaId: string): Promise<void> {
    await this.log({ action: 'publish_completed', post_id: postId, details: { mediaId } });
  }

  async publishFailed(postId: string, error: string): Promise<void> {
    await this.log({ action: 'publish_failed', post_id: postId, error });
  }

  async publishRetry(postId: string, attempt: number, error: string): Promise<void> {
    await this.log({ action: 'publish_retry', post_id: postId, details: { attempt }, error });
  }

  async instagramConnected(username: string): Promise<void> {
    await this.log({ action: 'instagram_connected', details: { username } });
  }

  async instagramDisconnected(): Promise<void> {
    await this.log({ action: 'instagram_disconnected' });
  }

  async instagramTokenRefreshed(expiresAt: string): Promise<void> {
    await this.log({ action: 'instagram_token_refreshed', details: { expiresAt } });
  }

  async telegramApproved(postId: string): Promise<void> {
    await this.log({ action: 'telegram_approved', post_id: postId });
  }

  async telegramRejected(postId: string, reason?: string): Promise<void> {
    await this.log({ action: 'telegram_rejected', post_id: postId, details: { reason } });
  }

  async captionGenerated(postId: string, version: number): Promise<void> {
    await this.log({ action: 'caption_generated', post_id: postId, details: { version } });
  }

  async hooksRegenerated(postId: string): Promise<void> {
    await this.log({ action: 'hooks_regenerated', post_id: postId });
  }
}

export const auditService = new AuditService();
