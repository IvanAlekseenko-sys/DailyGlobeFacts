import express from 'express';
import { config } from '../config/index.js';
import { logger } from '../utils/logger.js';
import { healthRouter } from '../routes/health.js';
import { authRouter } from '../routes/auth.js';

export function createServer() {
  const app = express();
  app.use(express.json());

  app.use('/', healthRouter);
  app.use('/auth', authRouter);

  app.listen(config.app.port, () => {
    logger.info({ port: config.app.port }, 'HTTP server listening');
  });

  return app;
}
