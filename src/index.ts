import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { loadSettings } from './db/settings.js';
import { bot } from './modules/telegram/bot.js';
import { carouselService } from './modules/carousel/carousel.service.js';

async function main() {
  logger.info('Starting DailyGlobeFacts...');

  await loadSettings();
  logger.info('Settings loaded');

  await carouselService.ensureBucket();
  logger.info('Storage bucket ready');

  await bot.api.setMyCommands([
    { command: 'start', description: 'Main menu' },
    { command: 'generate', description: 'Generate posts' },
    { command: 'list', description: 'List draft posts' },
    { command: 'stats', description: 'Statistics' },
    { command: 'cost', description: 'OpenAI costs' },
    { command: 'budget', description: 'Budget limits' },
  ]);
  logger.info('Bot menu commands registered');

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
