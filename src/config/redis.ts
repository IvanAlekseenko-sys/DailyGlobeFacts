import { ConnectionOptions } from 'bullmq';
import { config } from './index.js';

export const redisConnection: ConnectionOptions = {
  host: new URL(config.redis.url).hostname,
  port: parseInt(new URL(config.redis.url).port || '6379'),
  password: new URL(config.redis.url).password || undefined,
};
