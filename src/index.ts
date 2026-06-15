import { config } from './config/index.js';
import { logger } from './utils/logger.js';
import { loadSettings } from './db/settings.js';

async function main() {
  logger.info('Starting DailyGlobeFacts...');

  await loadSettings();
  logger.info('Settings loaded');

  logger.info({ port: config.app.port }, 'App ready');
}

main().catch((err) => {
  logger.error(err, 'Fatal error');
  process.exit(1);
});
