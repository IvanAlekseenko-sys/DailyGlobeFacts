import { instagramAuthService, InstagramAuth } from './auth.service.js';
import { Post } from '../content/content.types.js';
import { logger } from '../../utils/logger.js';
import { auditService } from '../audit/audit.service.js';

const FB_API = 'https://graph.facebook.com/v19.0';
const MAX_RETRIES = 3;
const BASE_DELAY_MS = 5000;

export class InstagramPublishService {

  async publishCarousel(post: Post): Promise<string> {
    const auth = instagramAuthService.getAuth();
    if (!auth) throw new Error('Instagram not connected. Use Connect Instagram first.');

    const { allowed, missingScopes } = await instagramAuthService.checkPublishPermissions();
    if (!allowed) {
      throw new Error(`Missing permissions: ${missingScopes.join(', ')}. Reconnect Instagram to grant all permissions.`);
    }

    const { valid } = await instagramAuthService.validateToken();
    if (!valid) {
      throw new Error('Instagram token is invalid or expired. Please reconnect.');
    }

    if (!post.image_urls || post.image_urls.length === 0) {
      throw new Error('No images rendered. Render the carousel first.');
    }

    // Retry loop with exponential backoff
    let lastError: string = '';
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      try {
        const mediaId = await this.attemptPublish(post, auth);
        logger.info({ postId: post.id, mediaId, attempt }, 'Instagram publish succeeded');
        return mediaId;
      } catch (err: any) {
        lastError = err.message;
        logger.warn({ postId: post.id, attempt, error: lastError }, 'Publish attempt failed');

        if (attempt < MAX_RETRIES) {
          const delay = BASE_DELAY_MS * Math.pow(2, attempt - 1);
          await auditService.publishRetry(post.id, attempt, lastError);
          logger.info({ postId: post.id, attempt, nextAttempt: attempt + 1, delayMs: delay }, 'Retrying publish...');
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw new Error(`Publish failed after ${MAX_RETRIES} attempts: ${lastError}`);
  }

  private async attemptPublish(post: Post, auth: InstagramAuth): Promise<string> {
    const token = auth.pageAccessToken;
    const igId = auth.instagramAccountId;
    const caption = this.buildCaption(post);

    logger.info({ postId: post.id, igId, imageCount: post.image_urls!.length }, 'Publishing to Instagram');

    if (post.image_urls!.length === 1) {
      const mediaId = await this.createSingleMedia(igId, token, post.image_urls![0], caption);
      return await this.publishContainer(igId, token, mediaId);
    }

    const childIds: string[] = [];
    for (let i = 0; i < post.image_urls!.length; i++) {
      const childId = await this.createChildMedia(igId, token, post.image_urls![i]);
      childIds.push(childId);
    }

    const parentId = await this.createCarouselContainer(igId, token, caption, childIds);
    return await this.publishContainer(igId, token, parentId);
  }

  private buildCaption(post: Post): string {
    const parts: string[] = [];
    if (post.caption) parts.push(post.caption);

    // Only add hashtags if caption doesn't already contain them
    const captionAlreadyHasTags = post.caption && post.caption.includes('#');
    if (!captionAlreadyHasTags && post.hashtags && post.hashtags.length > 0) {
      parts.push('', post.hashtags.map(h => h.startsWith('#') ? h : `#${h}`).join(' '));
    }

    const caption = parts.join('\n');
    // Instagram caption limit: 2200 chars
    return caption.length > 2200 ? caption.substring(0, 2197) + '...' : caption;
  }

  private async createSingleMedia(igId: string, token: string, imageUrl: string, caption: string): Promise<string> {
    const res = await fetch(`${FB_API}/${igId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: imageUrl,
        caption,
        access_token: token,
      }),
    });
    const data = await res.json() as { id?: string; error?: any };
    if (!data.id) throw new Error(`Create media failed: ${JSON.stringify(data.error)}`);
    return data.id;
  }

  private async createChildMedia(igId: string, token: string, imageUrl: string): Promise<string> {
    const res = await fetch(`${FB_API}/${igId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image_url: imageUrl,
        is_carousel_item: true,
        access_token: token,
      }),
    });
    const data = await res.json() as { id?: string; error?: any };
    if (!data.id) throw new Error(`Create child media failed: ${JSON.stringify(data.error)}`);
    return data.id;
  }

  private async createCarouselContainer(
    igId: string,
    token: string,
    caption: string,
    childIds: string[]
  ): Promise<string> {
    const res = await fetch(`${FB_API}/${igId}/media`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'CAROUSEL',
        children: childIds.join(','),
        caption,
        access_token: token,
      }),
    });
    const data = await res.json() as { id?: string; error?: any };
    if (!data.id) throw new Error(`Create carousel failed: ${JSON.stringify(data.error)}`);
    return data.id;
  }

  private async publishContainer(igId: string, token: string, containerId: string): Promise<string> {
    // Poll container status until ready
    for (let attempt = 0; attempt < 30; attempt++) {
      const statusRes = await fetch(`${FB_API}/${containerId}?fields=status_code&access_token=${token}`);
      const statusData = await statusRes.json() as { status_code?: string; error?: any };

      if (statusData.status_code === 'FINISHED') break;
      if (statusData.status_code === 'ERROR') {
        throw new Error(`Container processing failed: ${JSON.stringify(statusData)}`);
      }

      // Wait 2 seconds before next poll
      await new Promise(resolve => setTimeout(resolve, 2000));
    }

    const res = await fetch(`${FB_API}/${igId}/media_publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        creation_id: containerId,
        access_token: token,
      }),
    });
    const data = await res.json() as { id?: string; error?: any };
    if (!data.id) throw new Error(`Publish failed: ${JSON.stringify(data.error)}`);
    return data.id;
  }
}

export const instagramPublishService = new InstagramPublishService();
