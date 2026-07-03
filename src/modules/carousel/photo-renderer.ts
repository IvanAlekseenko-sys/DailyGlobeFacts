import { createCanvas, loadImage, CanvasRenderingContext2D, registerFont } from 'canvas';
import { SlideContent } from '../content/content.types.js';
import * as fs from 'fs';
import * as path from 'path';
import { addGradientOverlay, imageService, isPhotoRelevant, enrichSearchQuery, CACHE_DIR } from './image.service.js';

const WIDTH = 1080;
const HEIGHT = 1350;

const fontsDir = path.join(process.cwd(), 'assets', 'fonts');
registerFont(path.join(fontsDir, 'Montserrat-ExtraBold.ttf'), { family: 'Montserrat', weight: '800' });
registerFont(path.join(fontsDir, 'Montserrat-Bold.ttf'), { family: 'Montserrat', weight: '700' });
registerFont(path.join(fontsDir, 'Montserrat-Regular.ttf'), { family: 'Montserrat', weight: '400' });

const SAFE_MARGIN = 80;
const SAFE_LEFT = SAFE_MARGIN;
const SAFE_RIGHT = WIDTH - SAFE_MARGIN;
const SAFE_WIDTH = SAFE_RIGHT - SAFE_LEFT;
const CENTER_X = WIDTH / 2;

const ACCENT: Record<string, string> = {
  geography: '#4FC3F7', history: '#FFB74D', culture: '#81C784',
  economy: '#FFD54F', science: '#CE93D8', demography: '#EF9A9A',
  records: '#FF8A65', other: '#4FC3F7',
};

const font = {
  hero: (size: number) => `800 ${size}px Montserrat, sans-serif`,
  body: (size: number) => `400 ${size}px Montserrat, sans-serif`,
  branding: `700 18px Montserrat, sans-serif`,
  counter: `400 20px Montserrat, sans-serif`,
};

function truncateToWords(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  // Find last complete word that fits
  const truncated = text.substring(0, maxChars);
  const lastSpace = truncated.lastIndexOf(' ');
  return lastSpace > 0 ? truncated.substring(0, lastSpace) : truncated;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);

  // Fix orphan lines: if the last line has only 1 short word, merge it with previous
  if (lines.length > 1) {
    const last = lines[lines.length - 1];
    if (last.length <= 3) {
      const prev = lines[lines.length - 2];
      const merged = prev + ' ' + last;
      if (ctx.measureText(merged).width <= maxWidth) {
        lines.splice(lines.length - 2, 2, merged);
      }
    }
  }

  return lines.length > 0 ? lines : [''];
}

function hasOrphanLine(lines: string[]): boolean {
  if (lines.length < 2) return false;
  const last = lines[lines.length - 1];
  return last.length <= 3;
}

function fitHeroText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxSize: number, minSize: number, maxHeight: number): { lines: string[]; size: number } {
  let size = maxSize;
  ctx.font = font.hero(size);
  let lines = wrapText(ctx, text, maxWidth);
  let h = lines.length * size * 1.15;

  // Reduce font size if text is too tall OR if there's an orphan line
  while ((h > maxHeight || hasOrphanLine(lines)) && size > minSize) {
    size -= 4;
    ctx.font = font.hero(size);
    lines = wrapText(ctx, text, maxWidth);
    h = lines.length * size * 1.15;
  }

  // Final validation: if still orphaned after minSize, try one more merge
  if (hasOrphanLine(lines) && lines.length > 1) {
    const last = lines[lines.length - 1];
    const prev = lines[lines.length - 2];
    const merged = prev + ' ' + last;
    if (ctx.measureText(merged).width <= maxWidth) {
      lines.splice(lines.length - 2, 2, merged);
    }
  }

  return { lines, size };
}

function drawBranding(ctx: CanvasRenderingContext2D) {
  const x = SAFE_LEFT;
  const y = 64;
  const iconSize = 14;

  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.8;

  ctx.beginPath();
  ctx.arc(x + iconSize / 2, y - iconSize / 2 + 2, iconSize / 2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + iconSize / 2, y - iconSize / 2 + 2, iconSize / 2, iconSize * 0.15, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(x + iconSize / 2, y - iconSize / 2 + 2, iconSize * 0.2, iconSize / 2, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1.0;
  ctx.font = font.branding;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'left';
  ctx.fillText('DAILY GLOBE FACTS', x + iconSize + 8, y);
}

function drawSlideCounter(ctx: CanvasRenderingContext2D, current: number, total: number) {
  ctx.font = font.counter;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.textAlign = 'right';
  ctx.fillText(`${current}/${total}`, WIDTH - SAFE_MARGIN, HEIGHT - 60);
}

function drawIntroSlide(ctx: CanvasRenderingContext2D, headline: string, object: string) {
  const { lines: hookLines, size: hookSize } = fitHeroText(ctx, truncateToWords(headline.toUpperCase(), 50), SAFE_WIDTH, 72, 36, 300);
  const hookH = hookLines.length * hookSize * 1.15;

  const objSize = 20;
  ctx.font = font.body(objSize);
  const objLines = wrapText(ctx, object.toUpperCase(), SAFE_WIDTH - 60);
  const objH = objLines.length * objSize * 1.4;

  const gap = 20;
  const totalH = hookH + gap + objH;
  const startY = Math.min(HEIGHT - 350, HEIGHT - 100 - 90 - totalH);

  // Hook — white, ExtraBold, HERO
  ctx.font = font.hero(hookSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  let y = startY;
  for (const l of hookLines) { ctx.fillText(l, CENTER_X, y); y += hookSize * 1.15; }

  // Location — small, white, 70% opacity
  ctx.font = font.body(objSize);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  y += gap;
  for (const l of objLines) { ctx.fillText(l, CENTER_X, y); y += objSize * 1.4; }

  // Swipe indicator
  const swipeY = Math.max(y + 40, HEIGHT - 100);
  ctx.font = '400 16px Montserrat, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.textAlign = 'center';
  ctx.fillText('SWIPE FOR MORE →', CENTER_X, swipeY);
}

function drawFactSlide(ctx: CanvasRenderingContext2D, support: string, emphasis: string) {
  const { lines: heroLines, size: heroSize } = fitHeroText(ctx, truncateToWords(emphasis.toUpperCase(), 45), SAFE_WIDTH, 64, 36, 200);
  const heroH = heroLines.length * heroSize * 1.15;

  const supSize = 30;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, support, SAFE_WIDTH - 40);
  const supH = supLines.length * supSize * 1.4;

  const startY = HEIGHT - 200 - (heroH + 30 + supH);

  ctx.font = font.hero(heroSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, CENTER_X, y); y += heroSize * 1.15; }

  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  y += 30;
  for (const l of supLines) { ctx.fillText(l, CENTER_X, y); y += supSize * 1.4; }
}

function drawCtaSlide(ctx: CanvasRenderingContext2D, accent: string) {
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, HEIGHT / 2 - 160, WIDTH, 380);

  const cy = HEIGHT / 2;

  ctx.font = '400 22px Montserrat, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('DISCOVER MORE HIDDEN PLACES', CENTER_X, cy - 70);

  ctx.font = font.hero(48);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FOLLOW', CENTER_X, cy - 10);

  ctx.font = font.hero(40);
  ctx.fillStyle = accent;
  ctx.fillText('DAILY GLOBE FACTS', CENTER_X, cy + 50);

  ctx.font = '400 18px Montserrat, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('NEW EXTRAORDINARY PLACES EVERY DAY', CENTER_X, cy + 100);
}

async function renderPhotoSlide(slide: SlideContent, category: string, index: number, total: number, backgroundImage: Buffer): Promise<Buffer> {
  const accent = ACCENT[category] || ACCENT.other;
  const bg = await loadImage(backgroundImage);
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(bg, 0, 0, WIDTH, HEIGHT);
  drawBranding(ctx);
  drawSlideCounter(ctx, index, total);

  if (slide.type === 'intro') {
    drawIntroSlide(ctx, slide.text, slide.object || '');
  } else if (slide.type === 'cta') {
    drawCtaSlide(ctx, accent);
  } else {
    drawFactSlide(ctx, slide.text, slide.emphasis || '');
  }

  return canvas.toBuffer('image/png');
}

// Global offset for "New Images" — randomizes photo selection
let newImageOffset = 0;

export function setNewImageOffset(offset: number): void {
  newImageOffset = offset;
}

async function fetchPhotoTracked(query: string, category: string, usedIds: Set<number>): Promise<{ path: string; id: number } | null> {
  const enriched = enrichSearchQuery(query, category);
  const photos = await imageService.searchPhotos(enriched, 10);
  if (photos.length === 0) return null;

  const filtered = photos.filter(p => !usedIds.has(p.id) && isPhotoRelevant(p));
  const fallback = photos.filter(p => !usedIds.has(p.id));

  // Use offset to pick different photos on "New Images" requests
  const candidates = filtered.length > 0 ? filtered : fallback.length > 0 ? fallback : photos;
  const idx = candidates.length > 1 ? newImageOffset % candidates.length : 0;
  const photo = candidates[idx];
  usedIds.add(photo.id);

  const cachedPath = path.join(CACHE_DIR, `pexels_${photo.id}.jpg`);
  if (!fs.existsSync(cachedPath)) {
    await imageService.downloadPhoto(photo);
  }
  return { path: cachedPath, id: photo.id };
}

export async function renderPhotoCarousel(slides: SlideContent[], category: string, topic: string): Promise<Buffer[]> {
  const results: Buffer[] = [];
  const gradientBuffers: Buffer[] = [];
  const usedIds = new Set<number>();

  const heroPhoto = await fetchPhotoTracked(topic, category, usedIds);
  const heroPhotoPath = heroPhoto?.path || null;

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];

    // CTA: reuse previous gradient
    if (slide.type === 'cta') {
      const bg = gradientBuffers[gradientBuffers.length - 1] || null;
      results.push(bg
        ? await renderPhotoSlide(slide, category, i + 1, slides.length, bg)
        : await renderPhotoSlide(slide, category, i + 1, slides.length, Buffer.alloc(0))
      );
      continue;
    }

    // Determine search query
    const searchQuery = slide.photoQuery || (slide.type === 'fact' && slide.object) || topic;

    let photoPath: string | null = null;
    if (i > 0) {
      const tracked = await fetchPhotoTracked(String(searchQuery), category, usedIds);
      if (tracked) {
        photoPath = tracked.path;
      } else {
        const fallback = await fetchPhotoTracked(topic, category, usedIds);
        if (fallback) photoPath = fallback.path;
      }
    }
    if (!photoPath && heroPhotoPath) {
      photoPath = heroPhotoPath;
    }

    if (photoPath) {
      const gradientBuf = await addGradientOverlay(photoPath);
      gradientBuffers.push(gradientBuf);
      results.push(await renderPhotoSlide(slide, category, i + 1, slides.length, gradientBuf));
    } else {
      const canvas = createCanvas(WIDTH, HEIGHT);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0d1b2a';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      const fallbackBuf = canvas.toBuffer('image/png');
      gradientBuffers.push(fallbackBuf);
      results.push(await renderPhotoSlide(slide, category, i + 1, slides.length, fallbackBuf));
    }
  }

  return results;
}
