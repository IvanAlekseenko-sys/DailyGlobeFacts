import { ConnectionOptions } from 'bullmq';
import { config } from './index.js';

const redisUrl = config.redis.url;

export const redisConnection: ConnectionOptions | null = redisUrl
  ? {
      host: new URL(redisUrl).hostname,
      port: parseInt(new URL(redisUrl).port || '6379'),
      password: new URL(redisUrl).password || undefined,
    }
  : null;
