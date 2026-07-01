import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis.js';
import { config } from '../config/index.js';

function createQueue(name: string): Queue | null {
  if (!config.redis.url) {
    return null;
  }
  return new Queue(name, { connection: redisConnection! });
}

export const generateQueue = createQueue('generate');
export const carouselQueue = createQueue('carousel');
export const publishQueue = createQueue('publish');

export const isQueueAvailable = (): boolean => !!config.redis.url;
