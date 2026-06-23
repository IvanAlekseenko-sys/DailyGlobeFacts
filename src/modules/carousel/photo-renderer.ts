import { createCanvas, loadImage, CanvasRenderingContext2D, registerFont } from 'canvas';
import { SlideContent } from '../content/content.types.js';
import * as fs from 'fs';
import * as path from 'path';
import { addGradientOverlay, loadAndCropPhoto, imageService, isPhotoRelevant, PexelsPhoto } from './image.service.js';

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
  cta: `800 48px Montserrat, sans-serif`,
  ctaSub: `400 28px Montserrat, sans-serif`,
  objectLabel: (size: number = 18) => `700 ${size}px Montserrat, sans-serif`,
};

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
  return lines.length > 0 ? lines : [''];
}

function drawBranding(ctx: CanvasRenderingContext2D) {
  const x = SAFE_LEFT;
  const y = 64;
  const iconSize = 14;

  // Draw globe outline icon
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.8;

  // Circle
  ctx.beginPath();
  ctx.arc(x + iconSize / 2, y - iconSize / 2 + 2, iconSize / 2, 0, Math.PI * 2);
  ctx.stroke();

  // Horizontal equator
  ctx.beginPath();
  ctx.ellipse(x + iconSize / 2, y - iconSize / 2 + 2, iconSize / 2, iconSize * 0.15, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Vertical meridian
  ctx.beginPath();
  ctx.ellipse(x + iconSize / 2, y - iconSize / 2 + 2, iconSize * 0.2, iconSize / 2, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 1.0;

  // Brand text next to icon
  ctx.font = font.branding;
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.textAlign = 'left';
  ctx.fillText('DAILYGLOBEFACTS', x + iconSize + 8, y);
}

function drawObjectLabel(ctx: CanvasRenderingContext2D, object: string, y: number, accent: string) {
  const text = object.toUpperCase();
  ctx.font = font.objectLabel(18);
  const textW = ctx.measureText(text).width;
  const padX = 20;
  const padY = 10;
  const pillW = textW + padX * 2;
  const pillH = 18 + padY * 2;

  // Accent pill background — strong enough to be a visual anchor
  ctx.globalAlpha = 0.4;
  ctx.fillStyle = accent;
  ctx.beginPath();
  const rx = CENTER_X - pillW / 2;
  const ry = y - pillH / 2;
  const r = pillH / 2;
  ctx.moveTo(rx + r, ry);
  ctx.lineTo(rx + pillW - r, ry);
  ctx.arcTo(rx + pillW, ry, rx + pillW, ry + r, r);
  ctx.arcTo(rx + pillW, ry + pillH, rx + pillW - r, ry + pillH, r);
  ctx.lineTo(rx + r, ry + pillH);
  ctx.arcTo(rx, ry + pillH, rx, ry + pillH - r, r);
  ctx.arcTo(rx, ry, rx + r, ry, r);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1.0;

  // Pill text — full opacity, clear
  ctx.fillStyle = accent;
  ctx.globalAlpha = 1.0;
  ctx.textAlign = 'center';
  ctx.fillText(text, CENTER_X, y + 6);
  ctx.globalAlpha = 1.0;
}

function drawSlideCounter(ctx: CanvasRenderingContext2D, current: number, total: number) {
  ctx.font = font.counter;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.textAlign = 'right';
  ctx.fillText(`${current}/${total}`, WIDTH - SAFE_MARGIN, HEIGHT - 60);
}

// Photo-based slide types

function drawPhotoIntroSlide(ctx: CanvasRenderingContext2D, headline: string, object: string, accent: string) {
  const cleanHeadline = headline.toUpperCase().substring(0, 40);

  // Location name — HERO element, largest text, white
  const objText = object.toUpperCase();
  let objSize = 48;
  ctx.font = font.hero(objSize);
  let objLines = wrapText(ctx, objText, SAFE_WIDTH);
  let objH = objLines.length * objSize * 1.15;
  while (objH > 180 && objSize > 28) {
    objSize -= 4;
    ctx.font = font.hero(objSize);
    objLines = wrapText(ctx, objText, SAFE_WIDTH);
    objH = objLines.length * objSize * 1.15;
  }

  // Hook headline — secondary, accent color
  let hookSize = 36;
  ctx.font = font.hero(hookSize);
  let hookLines = wrapText(ctx, cleanHeadline, SAFE_WIDTH);
  let hookH = hookLines.length * hookSize * 1.15;

  const gap = 25;
  const totalH = objH + gap + hookH;

  // Dynamic: if total text is tall, push higher; ensure gap to swipe indicator
  const minSwipeGap = 100;
  const maxBottom = HEIGHT - 100 - minSwipeGap;
  const startY = Math.min(HEIGHT - 350, maxBottom - totalH);

  // Location name — white, ExtraBold, HERO status
  ctx.font = font.hero(objSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  let y = startY;
  for (const l of objLines) { ctx.fillText(l, CENTER_X, y); y += objSize * 1.15; }

  // Hook headline — accent color, smaller
  ctx.font = font.hero(hookSize);
  ctx.fillStyle = accent;
  y += gap;
  for (const l of hookLines) { ctx.fillText(l, CENTER_X, y); y += hookSize * 1.15; }

  // Swipe indicator — always below content with dynamic gap
  const swipeY = Math.max(y + 40, HEIGHT - 100);
  ctx.font = `400 16px Montserrat, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.textAlign = 'center';
  ctx.fillText('SWIPE FOR MORE →', CENTER_X, swipeY);
}

function drawPhotoFactSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string, accent: string, object: string, slideNum: number) {
  const heroText = emphasis.toUpperCase().substring(0, 35);
  let heroSize = 64;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroH = heroLines.length * heroSize * 1.15;

  while (heroH > 200 && heroSize > 36) {
    heroSize -= 4;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroH = heroLines.length * heroSize * 1.15;
  }

  let supSize = 30;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, text, SAFE_WIDTH - 40);
  const supH = supLines.length * supSize * 1.4;

  const totalH = heroH + 30 + supH;
  const startY = HEIGHT - 200 - totalH;

  // Hero — main element, no pill above
  ctx.font = font.hero(heroSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, CENTER_X, y); y += heroSize * 1.15; }

  // Support
  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  y += 30;
  for (const l of supLines) { ctx.fillText(l, CENTER_X, y); y += supSize * 1.4; }
}

function drawPhotoCtaSlide(ctx: CanvasRenderingContext2D, accent: string) {
  // Strong dark overlay for CTA readability
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  ctx.fillRect(0, HEIGHT / 2 - 160, WIDTH, 380);

  const cy = HEIGHT / 2;

  // Subtitle — draws from content journey
  ctx.font = `400 22px Montserrat, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('DISCOVER MORE PLACES LIKE THIS', CENTER_X, cy - 70);

  // Main CTA
  ctx.font = font.hero(48);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FOLLOW', CENTER_X, cy - 10);

  // Handle
  ctx.font = font.hero(42);
  ctx.fillStyle = accent;
  ctx.fillText('@DAILYGLOBEFACTS', CENTER_X, cy + 50);

  // Daily frequency hint
  ctx.font = `400 18px Montserrat, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillText('NEW HIDDEN PLACES EVERY DAY', CENTER_X, cy + 100);
}

// Main render function for photo-based slides
export async function renderPhotoSlide(
  slide: SlideContent,
  category: string,
  index: number,
  total: number,
  backgroundImage: Buffer
): Promise<Buffer> {
  const accent = ACCENT[category] || ACCENT.other;

  const bg = await loadImage(backgroundImage);
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  ctx.drawImage(bg, 0, 0, WIDTH, HEIGHT);

  drawBranding(ctx);
  drawSlideCounter(ctx, index, total);

  if (slide.type === 'intro') {
    drawPhotoIntroSlide(ctx, slide.text, slide.object || '', accent);
  } else if (slide.type === 'cta') {
    drawPhotoCtaSlide(ctx, accent);
  } else {
    drawPhotoFactSlide(ctx, slide.text, slide.emphasis || '', accent, slide.object || '', index);
  }

  return canvas.toBuffer('image/png');
}

// Enrich search queries with landscape/nature keywords for geography content
function enrichSearchQuery(query: string, category: string): string {
  const q = query.toLowerCase();

  // If it already contains landscape terms, return as-is
  if (/landscape|aerial|panorama|mountain|desert|ocean|lake|forest|volcano|canyon|spring|pool|hot|geyser|salt|mining/i.test(q)) {
    return q;
  }

  // Abstract geo-terms need concrete imagery
  if (/triangle|basin|region|zone|area|depression/i.test(q)) {
    return `${q} desert landscape`;
  }

  // People/culture terms
  if (/people|tribe|culture|community|worker|miner/i.test(q)) {
    return `${q} traditional africa`;
  }

  // Category-based suffixes
  if (category === 'geography' || category === 'records') {
    return `${q} landscape aerial`;
  }
  if (category === 'history') {
    return `${q} ruins ancient`;
  }
  if (category === 'culture') {
    return `${q} traditional culture`;
  }

  return `${q} landscape`;
}

// Search + download + cache photo by query, with diversity support
async function fetchPhoto(query: string, category: string = 'geography', excludeIds: Set<number> = new Set()): Promise<string | null> {
  const enrichedQuery = enrichSearchQuery(query, category);
  const photos = await imageService.searchPhotos(enrichedQuery, 8);
  if (photos.length === 0) return null;

  // Find first photo not already used in this carousel
  const photo = photos.find(p => !excludeIds.has(p.id)) || photos[0];

  const cacheDir = path.join(process.cwd(), 'assets', 'cache', 'pexels');
  const cachedPath = path.join(cacheDir, `pexels_${photo.id}.jpg`);

  if (fs.existsSync(cachedPath)) {
    return cachedPath;
  }

  const downloaded = await imageService.downloadPhoto(photo);
  fs.copyFileSync(downloaded, cachedPath);
  return cachedPath;
}

// Full carousel render — fetches photos and renders all slides
export async function renderPhotoCarousel(
  slides: SlideContent[],
  category: string,
  topic: string
): Promise<Buffer[]> {
  const results: Buffer[] = [];
  const gradientBuffers: Buffer[] = [];
  const usedPhotoIds = new Set<number>();

  // Helper to download and get photo ID for tracking
  async function fetchPhotoTracked(query: string): Promise<{ path: string; id: number } | null> {
    const enrichedQuery = enrichSearchQuery(query, category);
    const photos = await imageService.searchPhotos(enrichedQuery, 10);
    if (photos.length === 0) return null;

    // Filter: prefer unused, relevant photos. Fallback to any unused photo.
    const filtered = photos.filter(p => !usedPhotoIds.has(p.id) && isPhotoRelevant(p));
    const fallback = photos.filter(p => !usedPhotoIds.has(p.id));
    const photo = filtered[0] || fallback[0] || photos[0];
    usedPhotoIds.add(photo.id);
    const cacheDir = path.join(process.cwd(), 'assets', 'cache', 'pexels');
    const cachedPath = path.join(cacheDir, `pexels_${photo.id}.jpg`);
    if (!fs.existsSync(cachedPath)) {
      const downloaded = await imageService.downloadPhoto(photo);
      fs.copyFileSync(downloaded, cachedPath);
    }
    return { path: cachedPath, id: photo.id };
  }

  // Fetch a hero photo for the intro slide
  const heroPhoto = await fetchPhotoTracked(topic);
  const heroPhotoPath = heroPhoto?.path || null;

  for (let i = 0; i < slides.length; i++) {
    const slide = slides[i];

    if (slide.type === 'cta') {
      const prevGradient = gradientBuffers.length > 0 ? gradientBuffers[gradientBuffers.length - 1] : null;
      if (prevGradient) {
        const buf = await renderPhotoSlide(slide, category, i + 1, slides.length, prevGradient);
        results.push(buf);
      } else {
        const buf = await renderPhotoSlide(slide, category, i + 1, slides.length, Buffer.alloc(0));
        results.push(buf);
      }
      continue;
    }

    let searchQuery = topic;
    if (slide.photoQuery) {
      searchQuery = slide.photoQuery;
    } else if (slide.type === 'fact' && slide.object) {
      searchQuery = slide.object;
    }

    let photoPath: string | null = null;

    if (i > 0) {
      const tracked = await fetchPhotoTracked(searchQuery);
      if (tracked) {
        photoPath = tracked.path;
      } else {
        // Fallback to main topic
        const fallback = await fetchPhotoTracked(topic);
        if (fallback) photoPath = fallback.path;
      }
    }
    if (!photoPath && heroPhotoPath) {
      photoPath = heroPhotoPath;
    }

    if (photoPath) {
      const gradientBuf = await addGradientOverlay(photoPath);
      gradientBuffers.push(gradientBuf);
      const buf = await renderPhotoSlide(slide, category, i + 1, slides.length, gradientBuf);
      results.push(buf);
    } else {
      const canvas = createCanvas(WIDTH, HEIGHT);
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#0d1b2a';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      const fallbackBuf = canvas.toBuffer('image/png');
      gradientBuffers.push(fallbackBuf);
      const buf = await renderPhotoSlide(slide, category, i + 1, slides.length, fallbackBuf);
      results.push(buf);
    }
  }

  return results;
}
