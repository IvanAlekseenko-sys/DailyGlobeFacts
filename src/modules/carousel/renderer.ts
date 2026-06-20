import { createCanvas, loadImage, CanvasRenderingContext2D, registerFont } from 'canvas';
import { SlideContent } from '../content/content.types.js';
import * as fs from 'fs';
import * as path from 'path';

const WIDTH = 1080;
const HEIGHT = 1350;

// Register bundled fonts
const fontsDir = path.join(process.cwd(), 'assets', 'fonts');
registerFont(path.join(fontsDir, 'Montserrat-ExtraBold.ttf'), { family: 'Montserrat', weight: '800' });
registerFont(path.join(fontsDir, 'Montserrat-Bold.ttf'), { family: 'Montserrat', weight: '700' });
registerFont(path.join(fontsDir, 'Montserrat-Regular.ttf'), { family: 'Montserrat', weight: '400' });

// Layout
const ZONES = {
  branding: { top: 60, height: 40 },
  content: { top: 180, bottom: 1200, height: 1020 },
  slideCounter: { bottom: 60 },
};

const SAFE_MARGIN = 80;
const SAFE_LEFT = SAFE_MARGIN;
const SAFE_RIGHT = WIDTH - SAFE_MARGIN;
const SAFE_WIDTH = SAFE_RIGHT - SAFE_LEFT;
const CENTER_X = WIDTH / 2;

// Accent colors for different categories
const ACCENT_COLORS: Record<string, string> = {
  geography: '#4FC3F7',    // Light blue
  history: '#FFB74D',      // Orange
  culture: '#81C784',      // Green
  economy: '#FFD54F',      // Yellow
  science: '#CE93D8',      // Purple
  demography: '#EF9A9A',   // Red
  records: '#FF8A65',      // Deep orange
  other: '#FFFFFF',        // White
};

// Font definitions
const FONTS = {
  hero: (size: number) => `800 ${size}px Montserrat, Arial, sans-serif`,
  support: (size: number) => `400 ${size}px Montserrat, Arial, sans-serif`,
  hook: (size: number) => `800 ${size}px Montserrat, Arial, sans-serif`,
  brand: '700 18px Montserrat, Arial, sans-serif',
  counter: '400 20px Montserrat, Arial, sans-serif',
};

let bgTemplate: ReturnType<typeof loadImage> | null = null;

async function getBgTemplate(): Promise<ReturnType<typeof loadImage>> {
  if (!bgTemplate) {
    bgTemplate = loadImage(path.join(process.cwd(), 'assets', 'templates', 'bg-template.png'));
  }
  return bgTemplate;
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const testLine = line + word + ' ';
    if (ctx.measureText(testLine).width > maxWidth && line !== '') {
      lines.push(line.trim());
      line = word + ' ';
    } else {
      line = testLine;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

// Determine slide type from content
function getSlideType(emphasis: string | undefined): 'hero' | 'stat' | 'comparison' {
  if (!emphasis) return 'hero';
  if (/\d/.test(emphasis) && (emphasis.includes('KM') || emphasis.includes('°') || emphasis.includes('METER') || /\d+/.test(emphasis))) {
    return 'stat';
  }
  if (emphasis.includes('THAN') || emphasis.includes('VS') || emphasis.includes('OLDER') || emphasis.includes('LONGER') || emphasis.includes('BIGGER')) {
    return 'comparison';
  }
  return 'hero';
}

export async function renderSlide(slide: SlideContent, category: string, slideIndex: number, totalSlides: number): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  const bg = await getBgTemplate();
  ctx.drawImage(bg, 0, 0, WIDTH, HEIGHT);

  drawBranding(ctx);

  const accentColor = ACCENT_COLORS[category] || ACCENT_COLORS.other;

  if (slide.type === 'intro') {
    drawHookSlide(ctx, slide.text, accentColor);
  } else if (slide.type === 'cta') {
    drawCtaSlide(ctx, accentColor);
  } else {
    drawFactSlide(ctx, slide.text, slide.emphasis, accentColor);
  }

  drawSlideCounter(ctx, slideIndex, totalSlides);
  return canvas.toBuffer('image/png');
}

function drawBranding(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(SAFE_LEFT + 16, ZONES.branding.top + 20, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(SAFE_LEFT + 16, ZONES.branding.top + 20, 8, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(SAFE_LEFT, ZONES.branding.top + 20);
  ctx.lineTo(SAFE_LEFT + 32, ZONES.branding.top + 20);
  ctx.stroke();

  ctx.font = FONTS.brand;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.textAlign = 'left';
  ctx.fillText('DAILYGLOBEFACTS', SAFE_LEFT + 44, ZONES.branding.top + 26);
}

function drawHookSlide(ctx: CanvasRenderingContext2D, text: string, accent: string): void {
  const cleanText = text.replace(/[\u{1F600}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim();
  const upperText = cleanText.toUpperCase();

  let fontSize = 72;
  ctx.font = FONTS.hook(fontSize);
  let lines = wrapText(ctx, upperText, SAFE_WIDTH);
  let totalHeight = lines.length * fontSize * 1.2;

  while (totalHeight > ZONES.content.height - 100 && fontSize > 36) {
    fontSize -= 4;
    ctx.font = FONTS.hook(fontSize);
    lines = wrapText(ctx, upperText, SAFE_WIDTH);
    totalHeight = lines.length * fontSize * 1.2;
  }

  const contentCenter = ZONES.content.top + ZONES.content.height / 2;
  const startY = contentCenter - totalHeight / 2 + fontSize * 0.4;

  ctx.font = FONTS.hook(fontSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';

  let y = startY;
  for (const line of lines) {
    ctx.fillText(line, CENTER_X, y);
    y += fontSize * 1.2;
  }

  ctx.font = FONTS.support(24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('SWIPE FOR MORE \u2192', CENTER_X, HEIGHT - 100);
}

function drawFactSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string | undefined, accent: string): void {
  const heroText = emphasis ? emphasis.toUpperCase().substring(0, 35) : text.toUpperCase().substring(0, 35);
  const slideType = getSlideType(emphasis);

  let heroFontSize = 72;
  ctx.font = FONTS.hero(heroFontSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroHeight = heroLines.length * heroFontSize * 1.2;

  while (heroHeight > 250 && heroFontSize > 40) {
    heroFontSize -= 4;
    ctx.font = FONTS.hero(heroFontSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroHeight = heroLines.length * heroFontSize * 1.2;
  }

  const supportText = emphasis ? text : '';
  let supportFontSize = 36;
  let supportLines: string[] = [];
  let supportHeight = 0;

  if (supportText) {
    ctx.font = FONTS.support(supportFontSize);
    supportLines = wrapText(ctx, supportText, SAFE_WIDTH - 40);
    supportHeight = supportLines.length * supportFontSize * 1.4;

    while (supportLines.length > 3 && supportFontSize > 24) {
      supportFontSize -= 2;
      ctx.font = FONTS.support(supportFontSize);
      supportLines = wrapText(ctx, supportText, SAFE_WIDTH - 40);
      supportHeight = supportLines.length * supportFontSize * 1.4;
    }
  }

  const gap = supportText ? 50 : 0;
  const totalHeight = heroHeight + gap + supportHeight;
  const contentCenter = ZONES.content.top + ZONES.content.height / 2;

  let heroY = contentCenter - totalHeight / 2 + heroHeight * 0.4;
  let supportY = heroY + heroHeight / 2 + gap + supportFontSize * 0.4;

  // Draw accent bar for stat/comparison types
  if (slideType === 'stat' || slideType === 'comparison') {
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.15;
    ctx.fillRect(0, contentCenter - totalHeight / 2 - 20, WIDTH, totalHeight + 40);
    ctx.globalAlpha = 1;
  }

  // Draw hero text with accent color for stats
  ctx.font = FONTS.hero(heroFontSize);
  ctx.fillStyle = slideType === 'stat' ? accent : '#FFFFFF';
  ctx.textAlign = 'center';

  let y = heroY - heroHeight / 2 + heroFontSize * 0.4;
  for (const line of heroLines) {
    ctx.fillText(line, CENTER_X, y);
    y += heroFontSize * 1.2;
  }

  // Draw support text
  if (supportText) {
    ctx.font = FONTS.support(supportFontSize);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.textAlign = 'center';

    y = supportY - supportHeight / 2 + supportFontSize * 0.4;
    for (const line of supportLines) {
      ctx.fillText(line, CENTER_X, y);
      y += supportFontSize * 1.4;
    }
  }
}

function drawCtaSlide(ctx: CanvasRenderingContext2D, accent: string): void {
  const contentCenter = ZONES.content.top + ZONES.content.height / 2;

  ctx.font = FONTS.support(72);
  ctx.textAlign = 'center';
  ctx.fillStyle = accent;
  ctx.fillText('\u2764\uFE0F', CENTER_X, contentCenter - 120);

  ctx.font = FONTS.hero(48);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FOLLOW', CENTER_X, contentCenter);
  ctx.fillText('@DAILYGLOBEFACTS', CENTER_X, contentCenter + 65);

  ctx.font = FONTS.support(28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('FOR MORE AMAZING FACTS', CENTER_X, contentCenter + 130);
}

function drawSlideCounter(ctx: CanvasRenderingContext2D, current: number, total: number): void {
  ctx.font = FONTS.counter;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.textAlign = 'right';
  ctx.fillText(`${current} / ${total}`, WIDTH - SAFE_MARGIN, HEIGHT - ZONES.slideCounter.bottom);
}

// Quality validation
export function validateCarouselQuality(slides: SlideContent[]): { score: number; issues: string[] } {
  let score = 0;
  const issues: string[] = [];

  // Check for variety in emphasis text
  const emphases = slides.filter(s => s.type === 'fact').map(s => s.emphasis || '');
  const uniqueEmphases = new Set(emphases);
  if (uniqueEmphases.size < emphases.length * 0.8) {
    issues.push('Too repetitive emphasis text');
  } else {
    score += 25;
  }

  // Check for numbers/statistics (wow factor)
  const hasNumbers = slides.some(s => s.emphasis && /\d/.test(s.emphasis));
  if (hasNumbers) {
    score += 25;
  } else {
    issues.push('No statistics/numbers found');
  }

  // Check for comparisons
  const hasComparison = slides.some(s => s.emphasis && /THAN|VS|OLDER|LONGER|BIGGER/i.test(s.emphasis));
  if (hasComparison) {
    score += 25;
  } else {
    issues.push('No comparisons found');
  }

  // Check for reasonable text length
  const tooLong = slides.filter(s => s.type === 'fact' && s.text && s.text.split(' ').length > 20);
  if (tooLong.length === 0) {
    score += 25;
  } else {
    issues.push(`${tooLong.length} slides have too much text`);
  }

  return { score, issues };
}
