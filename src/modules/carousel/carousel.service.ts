import { renderSlide } from './renderer.js';
import { renderPhotoCarousel } from './photo-renderer.js';
import { contentService } from '../content/content.service.js';
import { Post, SlideContent } from '../content/content.types.js';
import { supabase } from '../../db/supabase.js';
import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

export class CarouselService {
  async buildCarousel(postId: string): Promise<string[]> {
    const post = await contentService.getById(postId);
    if (!post) throw new Error(`Post not found: ${postId}`);

    logger.info({ postId, slides: post.slides.length }, 'Building carousel');

    const imageUrls: string[] = [];
    const hasPexelsKey = !!process.env.PEXELS_API_KEY;

    let buffers: Buffer[];
    if (hasPexelsKey) {
      logger.info({ postId }, 'Using photo renderer (Pexels)');
      buffers = await renderPhotoCarousel(post.slides, post.category, post.topic);
    } else {
      logger.info({ postId }, 'Using template renderer (no Pexels key)');
      buffers = [];
      for (let i = 0; i < post.slides.length; i++) {
        buffers.push(await renderSlide(post.slides[i], post.category, i + 1, post.slides.length));
      }
    }

    for (let i = 0; i < buffers.length; i++) {
      const fileName = `${post.batch_id}/${postId}_slide_${i + 1}.png`;
      const url = await this.uploadToStorage(fileName, buffers[i]);
      imageUrls.push(url);
      logger.info({ postId, slide: i + 1, url }, 'Slide uploaded');
    }

    await contentService.markRendered(postId, imageUrls);
    logger.info({ postId, imageCount: imageUrls.length }, 'Carousel built');

    return imageUrls;
  }

  async renderPreview(postId: string): Promise<Buffer[]> {
    const post = await contentService.getById(postId);
    if (!post) throw new Error(`Post not found: ${postId}`);

    const hasPexelsKey = !!process.env.PEXELS_API_KEY;

    if (hasPexelsKey) {
      logger.info({ postId }, 'Preview: photo renderer');
      return await renderPhotoCarousel(post.slides, post.category, post.topic);
    }

    logger.info({ postId }, 'Preview: template renderer');
    const buffers: Buffer[] = [];
    for (let i = 0; i < post.slides.length; i++) {
      buffers.push(await renderSlide(post.slides[i], post.category, i + 1, post.slides.length));
    }
    return buffers;
  }

  private async uploadToStorage(fileName: string, buffer: Buffer): Promise<string> {
    const { data, error } = await supabase.storage
      .from(config.supabase.storageBucket)
      .upload(fileName, buffer, {
        contentType: 'image/png',
        upsert: true,
      });

    if (error) throw error;

    const { data: urlData } = supabase.storage
      .from(config.supabase.storageBucket)
      .getPublicUrl(fileName);

    return urlData.publicUrl;
  }

  async ensureBucket(): Promise<void> {
    const { data: buckets } = await supabase.storage.listBuckets();
    const exists = buckets?.some(b => b.name === config.supabase.storageBucket);

    if (!exists) {
      const { error } = await supabase.storage.createBucket(config.supabase.storageBucket, {
        public: true,
      });
      if (error && !error.message.includes('already exists')) {
        throw error;
      }
      logger.info({ bucket: config.supabase.storageBucket }, 'Storage bucket created');
    }
  }
}

export const carouselService = new CarouselService();
