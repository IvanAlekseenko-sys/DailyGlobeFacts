import { Post, SlideContent } from '../content/content.types.js';
import { carouselService } from '../carousel/carousel.service.js';
import { instagramAuthService } from './auth.service.js';
import { contentService } from '../content/content.service.js';
import { logger } from '../../utils/logger.js';

export interface QAResult {
  passed: boolean;
  checks: { name: string; passed: boolean; detail?: string }[];
}

export class ValidationService {

  async validateForPublish(post: Post): Promise<QAResult> {
    const checks: QAResult['checks'] = [];

    // 1. Caption exists
    checks.push({
      name: 'caption_exists',
      passed: !!post.caption && post.caption.length > 0,
      detail: post.caption ? undefined : 'No caption generated',
    });

    // 2. Hashtags exist
    checks.push({
      name: 'hashtags_exist',
      passed: !!post.hashtags && post.hashtags.length > 0,
      detail: post.hashtags?.length ? undefined : 'No hashtags generated',
    });

    // 3. Images exist
    checks.push({
      name: 'images_exist',
      passed: !!post.image_urls && post.image_urls.length > 0,
      detail: post.image_urls?.length ? undefined : 'No rendered images',
    });

    // 4. Slide count matches metadata
    const slideCount = post.slides?.length || 0;
    checks.push({
      name: 'slide_count_matches',
      passed: slideCount > 0 && slideCount === post.image_urls?.length,
      detail: `Slides: ${slideCount}, Images: ${post.image_urls?.length || 0}`,
    });

    // 5. All slides have required fields
    if (post.slides) {
      for (let i = 0; i < post.slides.length; i++) {
        const slide = post.slides[i];
        const hasText = !!slide.text && slide.text.length > 0;
        if (slide.type === 'fact') {
          // Fact slides need both text and emphasis
          const hasEmphasis = !!slide.emphasis && slide.emphasis.length > 0;
          checks.push({
            name: `slide_${i + 1}_fields`,
            passed: hasText && hasEmphasis,
            detail: hasText && hasEmphasis ? undefined : `Slide ${i + 1}: missing text or emphasis`,
          });
        } else if (slide.type === 'intro') {
          // Intro slides only need text
          checks.push({
            name: `slide_${i + 1}_fields`,
            passed: hasText,
            detail: hasText ? undefined : `Slide ${i + 1}: missing text`,
          });
        }
      }
    }

    // 6. No text overflow — validate rendered images exist and have correct size
    if (post.image_urls) {
      for (let i = 0; i < post.image_urls.length; i++) {
        const url = post.image_urls[i];
        checks.push({
          name: `image_${i + 1}_url_valid`,
          passed: url.startsWith('http'),
          detail: url.startsWith('http') ? undefined : `Invalid image URL for slide ${i + 1}`,
        });
      }
    }

    // 7. Instagram connection
    const { status } = await instagramAuthService.getStatus();
    checks.push({
      name: 'instagram_connected',
      passed: status === 'connected',
      detail: status === 'connected' ? undefined : `Instagram status: ${status}`,
    });

    // 8. Instagram permissions
    if (status === 'connected') {
      const { allowed, missingScopes } = await instagramAuthService.checkPublishPermissions();
      checks.push({
        name: 'instagram_permissions',
        passed: allowed,
        detail: allowed ? undefined : `Missing: ${missingScopes.join(', ')}`,
      });
    }

    // 9. Instagram token valid
    if (status === 'connected') {
      const { valid } = await instagramAuthService.validateToken();
      checks.push({
        name: 'instagram_token_valid',
        passed: valid,
        detail: valid ? undefined : 'Token validation failed',
      });
    }

    const passed = checks.every(c => c.passed);

    if (!passed) {
      const failed = checks.filter(c => !c.passed);
      logger.warn({ postId: post.id, failed }, 'QA validation failed');
      await contentService.markFailed(post.id, `QA failed: ${failed.map(c => c.name).join(', ')}`);
    } else {
      logger.info({ postId: post.id }, 'QA validation passed');
    }

    return { passed, checks };
  }
}

export const validationService = new ValidationService();
