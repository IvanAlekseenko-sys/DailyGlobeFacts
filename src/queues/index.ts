import { Queue } from 'bullmq';
import { redisConnection } from '../config/redis.js';

export const generateQueue = new Queue('generate', { connection: redisConnection });
export const carouselQueue = new Queue('carousel', { connection: redisConnection });
export const publishQueue = new Queue('publish', { connection: redisConnection });
