import { bot } from '../telegram/bot.js';
import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

class NotificationService {

  private async send(text: string): Promise<void> {
    try {
      const chatId = config.telegram.chatId;
      if (!chatId) return;
      await bot.api.sendMessage(chatId, text);
    } catch (err) {
      logger.error({ error: err }, 'Notification send failed');
    }
  }

  async notifyPostGenerated(headline: string, topic: string): Promise<void> {
    await this.send(
      `📰 New post generated\n\n` +
      `*${headline}*\n` +
      `${topic}\n\n` +
      `Use /list to review.`
    );
  }

  async notifyQaFailed(headline: string, reasons: string): Promise<void> {
    await this.send(
      `❌ QA Failed\n\n` +
      `*${headline}*\n\n` +
      `${reasons}`
    );
  }

  async notifyWaitingApproval(headline: string): Promise<void> {
    await this.send(
      `👀 Waiting approval\n\n` +
      `*${headline}*\n\n` +
      `Review and approve to continue.`
    );
  }

  async notifyScheduled(headline: string, scheduledAt: string): Promise<void> {
    const time = new Date(scheduledAt).toLocaleString('ru-RU', { timeZone: config.app.tz });
    await this.send(
      `🕗 Scheduled\n\n` +
      `*${headline}*\n` +
      `Will publish at: ${time}`
    );
  }

  async notifyPublished(headline: string, mediaId: string): Promise<void> {
    await this.send(
      `✅ Published!\n\n` +
      `*${headline}*\n` +
      `Instagram ID: ${mediaId}`
    );
  }

  async notifyPublishFailed(headline: string, error: string): Promise<void> {
    await this.send(
      `❌ Publish failed\n\n` +
      `*${headline}*\n\n` +
      `${error}\n\n` +
      `Check /queue for details.`
    );
  }

  async notifyPublishRetry(headline: string, attempt: number, error: string): Promise<void> {
    await this.send(
      `🔄 Publish retry ${attempt}/3\n\n` +
      `*${headline}*\n` +
      `${error}`
    );
  }

  async notifyQueueEmpty(): Promise<void> {
    await this.send(
      `📭 Publish queue is empty.\n` +
      `No posts available for publishing.`
    );
  }

  async notifyNoUpcoming(): Promise<void> {
    await this.send(
      `⚠️ No posts scheduled for tomorrow.\n` +
      `Queue has posts but none scheduled within 24h.`
    );
  }

  async notifyLowQueue(count: number): Promise<void> {
    await this.send(
      `⚠️ Low queue: only ${count} post(s) scheduled.\n` +
      `Consider generating more content.`
    );
  }

  async notifyTokenExpiring(daysLeft: number): Promise<void> {
    await this.send(
      `⚠️ Instagram token expires in ${daysLeft} days.\n` +
      `Auto-refresh will attempt tonight.`
    );
  }
}

export const notificationService = new NotificationService();
