import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { loadSettings } from './db/settings.js';
import { bot } from './modules/telegram/bot.js';
import { carouselService } from './modules/carousel/carousel.service.js';
import { createServer } from './server/index.js';
import cron from 'node-cron';
import { instagramAuthService } from './modules/instagram/auth.service.js';
import { schedulerService } from './modules/scheduler/scheduler.service.js';
import { notificationService } from './modules/scheduler/notification.service.js';

async function main() {
  logger.info('Starting DailyGlobeFacts...');

  await loadSettings();
  logger.info('Settings loaded');

  await carouselService.ensureBucket();
  logger.info('Storage bucket ready');

  createServer();
  logger.info('HTTP server started');

  // Token refresh cron — daily at 03:00
  cron.schedule('0 3 * * *', async () => {
    try {
      if (instagramAuthService.needsRefresh()) {
        logger.info('Instagram token needs refresh, refreshing...');
        await instagramAuthService.refreshToken();
        logger.info('Instagram token refreshed successfully');
      } else {
        logger.info('Instagram token OK, no refresh needed');
      }
    } catch (err) {
      logger.error({ error: err }, 'Instagram token refresh failed');
    }
  });
  logger.info('Token refresh cron scheduled (daily 03:00)');

  // Start scheduler (auto-publish + monitoring)
  schedulerService.start();

  // Check token on startup
  try {
    const { status, daysUntilExpiry } = await instagramAuthService.getStatus();
    logger.info({ status, daysUntilExpiry }, 'Instagram status on startup');
    if (status === 'token_expired') {
      logger.warn('Instagram token expired — user needs to reconnect');
    } else if (instagramAuthService.needsRefresh()) {
      await instagramAuthService.refreshToken();
      logger.info('Instagram token refreshed on startup');
    }
  } catch (err) {
    logger.error({ error: err }, 'Instagram startup check failed');
  }

  await bot.api.setMyCommands([
    { command: 'start', description: 'Main menu' },
    { command: 'help', description: 'All commands' },
    { command: 'generate', description: 'Generate posts' },
    { command: 'list', description: 'List posts' },
    { command: 'queue', description: 'Publish queue' },
    { command: 'preview', description: 'Preview carousel' },
    { command: 'render', description: 'Build carousel' },
    { command: 'stats', description: 'Statistics' },
    { command: 'cost', description: 'OpenAI costs' },
    { command: 'budget', description: 'Budget limits' },
    { command: 'categories', description: 'Category balance' },
  ]);
  logger.info('Bot menu commands registered');

  bot.start({
    onStart: () => logger.info('Telegram bot started'),
  });
  logger.info('Telegram bot polling started');

  logger.info({ port: config.app.port }, 'App ready');

  // Graceful shutdown
  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutdown signal received, stopping...');
    bot.stop();
    process.exit(0);
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

main().catch((err) => {
  logger.error(err, 'Fatal error');
  process.exit(1);
});
