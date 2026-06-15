import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { loadSettings } from './db/settings.js';
import { bot } from './modules/telegram/bot.js';

async function main() {
  logger.info('Starting DailyGlobeFacts...');

  await loadSettings();
  logger.info('Settings loaded');

  bot.start({
    onStart: () => logger.info('Telegram bot started'),
  });
  logger.info('Telegram bot polling started');

  logger.info({ port: config.app.port }, 'App ready');
}

main().catch((err) => {
  logger.error(err, 'Fatal error');
  process.exit(1);
});
