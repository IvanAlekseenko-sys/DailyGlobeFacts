import cron from 'node-cron';
import { queueService } from '../publisher/queue.service.js';
import { carouselService } from '../carousel/carousel.service.js';
import { instagramPublishService } from '../instagram/publish.service.js';
import { instagramAuthService } from '../instagram/auth.service.js';
import { contentService } from '../content/content.service.js';
import { validationService } from '../instagram/validation.service.js';
import { auditService } from '../audit/audit.service.js';
import { notificationService } from './notification.service.js';
import { logger } from '../../utils/logger.js';

class SchedulerService {
  private isRunning = false;

  start() {
    // Auto-publish every 5 minutes
    cron.schedule('*/5 * * * *', async () => {
      if (this.isRunning) {
        logger.debug('Scheduler cycle skipped — already running');
        return;
      }
      await this.processQueue();
    });

    // Queue monitoring — twice daily at 12:00 and 18:00
    cron.schedule('0 12,18 * * *', async () => {
      await this.monitorQueue();
    });

    logger.info('Scheduler started (publish every 5min, monitor every hour)');
  }

  async processQueue(): Promise<void> {
    this.isRunning = true;
    try {
      const entry = await queueService.getNextToPublish();
      if (!entry) return;

      await this.publishEntry(entry);
    } catch (err) {
      logger.error({ error: err }, 'Scheduler cycle failed');
    } finally {
      this.isRunning = false;
    }
  }

  async publishEntry(entry: { id: string; post_id: string }): Promise<boolean> {
    logger.info({ queueId: entry.id, postId: entry.post_id }, 'Processing queue entry');

    try {
      // Load post
      let post = await contentService.getById(entry.post_id);
      if (!post) {
        logger.error({ postId: entry.post_id }, 'Post not found');
        return false;
      }

      // Auto-render if no images
      if (!post.image_urls || post.image_urls.length === 0) {
        logger.info({ postId: entry.post_id }, 'Auto-rendering: no images found');
        await auditService.renderStarted(entry.post_id);
        try {
          const imageUrls = await carouselService.buildCarousel(entry.post_id);
          post = (await contentService.getById(entry.post_id))!;
          logger.info({ postId: entry.post_id, imageCount: imageUrls.length }, 'Auto-render complete');
          await auditService.renderCompleted(entry.post_id, imageUrls.length);
        } catch (renderErr: any) {
          logger.error({ error: renderErr.message, postId: entry.post_id }, 'Auto-render failed');
          await auditService.renderFailed(entry.post_id, renderErr.message);
          await queueService.markFailed(entry.id, `Auto-render failed: ${renderErr.message}`);
          return false;
        }
      }

      // Validate
      await queueService.markPublishing(entry.id);
      await auditService.publishStarted(entry.post_id);

      const qa = await validationService.validateForPublish(post);
      if (!qa.passed) {
        const failed = qa.checks.filter(c => !c.passed);
        const failedNames = failed.map(c => c.name).join(', ');
        await queueService.markFailed(entry.id, `QA failed: ${failedNames}`);
        await auditService.qaFailed(entry.post_id, failed.map(c => c.name));
        await notificationService.notifyQaFailed(post.headline, failedNames);
        return false;
      }

      await auditService.qaPassed(entry.post_id);

      // Publish
      const mediaId = await instagramPublishService.publishCarousel(post);
      await queueService.markPublished(entry.id, mediaId);
      await contentService.markPublished(entry.post_id, mediaId);
      await auditService.publishCompleted(entry.post_id, mediaId);

      await notificationService.notifyPublished(post.headline, mediaId);
      return true;

    } catch (error: any) {
      logger.error({ error: error.message, postId: entry.post_id }, 'Publish failed');

      await queueService.markFailed(entry.id, error.message);
      await auditService.publishFailed(entry.post_id, error.message);

      const entryData = await queueService.getQueue()
        .then(q => q.find(e => e.id === entry.id));

      const post = await contentService.getById(entry.post_id);
      const headline = post?.headline || entry.post_id;

      if (entryData && entryData.retry_count < entryData.max_retries) {
        await notificationService.notifyPublishRetry(headline, entryData.retry_count + 1, error.message);
      } else {
        await notificationService.notifyPublishFailed(headline, error.message);
      }

      return false;
    }
  }

  async monitorQueue(): Promise<void> {
    try {
      const queued = await queueService.getQueuedCount();

      if (queued === 0) {
        await notificationService.notifyQueueEmpty();
      } else if (queued <= 2) {
        await notificationService.notifyLowQueue(queued);
      }

      logger.info({ queued }, 'Queue status');
    } catch (err) {
      logger.error({ error: err }, 'Queue monitoring failed');
    }
  }
}

export const schedulerService = new SchedulerService();
