import { renderSlide } from './renderer.js';
import { renderPhotoCarousel } from './photo-renderer.js';
import { contentService } from '../content/content.service.js';
import { Post, SlideContent } from '../content/content.types.js';
import { supabase } from '../../db/supabase.js';
import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

function hasPexelsKey(): boolean {
  return !!process.env.PEXELS_API_KEY;
}

export class CarouselService {
  async buildCarousel(postId: string): Promise<string[]> {
    const post = await contentService.getById(postId);
    if (!post) throw new Error(`Post not found: ${postId}`);

    logger.info({ postId, slides: post.slides.length, renderer: hasPexelsKey() ? 'photo' : 'template' }, 'Building carousel');

    const buffers = hasPexelsKey()
      ? await renderPhotoCarousel(post.slides, post.category, post.topic)
      : await this.renderTemplate(post.slides, post.category);

    const imageUrls: string[] = [];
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

    logger.info({ postId, renderer: hasPexelsKey() ? 'photo' : 'template' }, 'Preview');

    return hasPexelsKey()
      ? await renderPhotoCarousel(post.slides, post.category, post.topic)
      : await this.renderTemplate(post.slides, post.category);
  }

  private async renderTemplate(slides: SlideContent[], category: string): Promise<Buffer[]> {
    const buffers: Buffer[] = [];
    for (let i = 0; i < slides.length; i++) {
      buffers.push(await renderSlide(slides[i], category, i + 1, slides.length));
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
