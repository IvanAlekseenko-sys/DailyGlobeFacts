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

// Layout zones
const ZONES = {
  branding: { top: 60, height: 40 },
  content: { top: 180, bottom: 1200, height: 1020 },
  slideCounter: { bottom: 60, height: 30 },
};

const SAFE_MARGIN = 80;
const SAFE_LEFT = SAFE_MARGIN;
const SAFE_RIGHT = WIDTH - SAFE_MARGIN;
const SAFE_WIDTH = SAFE_RIGHT - SAFE_LEFT;
const CENTER_X = WIDTH / 2;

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

// Text wrapping helper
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

// Main render function
export async function renderSlide(slide: SlideContent, category: string, slideIndex: number, totalSlides: number): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  const bg = await getBgTemplate();
  ctx.drawImage(bg, 0, 0, WIDTH, HEIGHT);

  drawBranding(ctx);

  if (slide.type === 'intro') {
    drawHookSlide(ctx, slide.text);
  } else if (slide.type === 'cta') {
    drawCtaSlide(ctx);
  } else {
    drawFactSlide(ctx, slide.text, slide.emphasis);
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

function drawHookSlide(ctx: CanvasRenderingContext2D, text: string): void {
  const cleanText = text.replace(/[\u{1F600}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim();
  const upperText = cleanText.toUpperCase();

  // Find optimal font size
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

  // Center in content zone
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

  // Swipe hint
  ctx.font = FONTS.support(24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('SWIPE FOR MORE \u2192', CENTER_X, HEIGHT - 100);
}

function drawFactSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string | undefined): void {
  // Hero text (emphasis) - large, bold, 2-5 words
  const heroText = emphasis ? emphasis.toUpperCase().substring(0, 30) : text.toUpperCase().substring(0, 30);
  let heroFontSize = 72;
  ctx.font = FONTS.hero(heroFontSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroHeight = heroLines.length * heroFontSize * 1.2;

  // Reduce if too long
  while (heroHeight > 200 && heroFontSize > 40) {
    heroFontSize -= 4;
    ctx.font = FONTS.hero(heroFontSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroHeight = heroLines.length * heroFontSize * 1.2;
  }

  // Support text - regular weight, 1-2 sentences
  const supportText = emphasis ? text : '';
  let supportFontSize = 36;
  let supportLines: string[] = [];
  let supportHeight = 0;

  if (supportText) {
    ctx.font = FONTS.support(supportFontSize);
    supportLines = wrapText(ctx, supportText, SAFE_WIDTH - 40);
    supportHeight = supportLines.length * supportFontSize * 1.4;

    // Reduce if too long
    while (supportLines.length > 3 && supportFontSize > 24) {
      supportFontSize -= 2;
      ctx.font = FONTS.support(supportFontSize);
      supportLines = wrapText(ctx, supportText, SAFE_WIDTH - 40);
      supportHeight = supportLines.length * supportFontSize * 1.4;
    }
  }

  // Calculate positions
  const gap = supportText ? 50 : 0;
  const totalHeight = heroHeight + gap + supportHeight;
  const contentCenter = ZONES.content.top + ZONES.content.height / 2;

  // Position hero above center, support below
  const heroY = contentCenter - totalHeight / 2 + heroHeight * 0.4;
  const supportY = heroY + heroHeight / 2 + gap + supportFontSize * 0.4;

  // Draw hero text
  ctx.font = FONTS.hero(heroFontSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';

  let y = heroY - heroHeight / 2 + heroFontSize * 0.4;
  for (const line of heroLines) {
    ctx.fillText(line, CENTER_X, y);
    y += heroFontSize * 1.2;
  }

  // Draw support text
  if (supportText) {
    ctx.font = FONTS.support(supportFontSize);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
    ctx.textAlign = 'center';

    y = supportY - supportHeight / 2 + supportFontSize * 0.4;
    for (const line of supportLines) {
      ctx.fillText(line, CENTER_X, y);
      y += supportFontSize * 1.4;
    }
  }
}

function drawCtaSlide(ctx: CanvasRenderingContext2D): void {
  const contentCenter = ZONES.content.top + ZONES.content.height / 2;

  ctx.font = FONTS.support(72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('\u2764\uFE0F', CENTER_X, contentCenter - 120);

  ctx.font = FONTS.hero(48);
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

// Validation
export function validateSlideContent(text: string, emphasis?: string): { valid: boolean; issues: string[] } {
  const issues: string[] = [];
  if (text.split(' ').length > 20) issues.push('Text too long');
  if (emphasis && emphasis.split(' ').length > 5) issues.push('Emphasis too long');
  return { valid: issues.length === 0, issues };
}
