import { createCanvas, loadImage, CanvasRenderingContext2D, registerFont } from 'canvas';
import { SlideContent } from '../content/content.types.js';
import * as fs from 'fs';
import * as path from 'path';

const WIDTH = 1080;
const HEIGHT = 1350;

// Register fonts that support more characters
try {
  const fontDir = path.join(process.cwd(), 'assets', 'fonts');
  if (fs.existsSync(fontDir)) {
    const fonts = fs.readdirSync(fontDir).filter(f => f.endsWith('.ttf'));
    fonts.forEach(font => {
      registerFont(path.join(fontDir, font), { family: 'DailyGlobe' });
    });
  }
} catch (e) {
  // Font registration failed, will use fallback
}

const FONT_FAMILY = 'Arial, Helvetica, sans-serif';

let bgTemplate: ReturnType<typeof loadImage> | null = null;

async function getBgTemplate(): Promise<ReturnType<typeof loadImage>> {
  if (!bgTemplate) {
    const templatePath = path.join(process.cwd(), 'assets', 'templates', 'bg-template.png');
    bgTemplate = loadImage(templatePath);
  }
  return bgTemplate;
}

const BRANDING = { x: 60, y: 80 };
const CTA_Y = HEIGHT - 100;
const SAFE_LEFT = 80;
const SAFE_RIGHT = WIDTH - 80;
const SAFE_TOP = 160;
const SAFE_BOTTOM = HEIGHT - 180;
const CENTER_X = WIDTH / 2;
const CENTER_Y = HEIGHT / 2;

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
    drawFactSlide(ctx, slide.text, slide.emphasis, slideIndex);
  }

  drawSlideCounter(ctx, slideIndex, totalSlides);

  return canvas.toBuffer('image/png');
}

function drawBranding(ctx: CanvasRenderingContext2D): void {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(BRANDING.x + 16, BRANDING.y, 16, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(BRANDING.x + 16, BRANDING.y, 8, 16, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(BRANDING.x, BRANDING.y);
  ctx.lineTo(BRANDING.x + 32, BRANDING.y);
  ctx.stroke();

  ctx.font = `18px ${FONT_FAMILY}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
  ctx.textAlign = 'left';
  ctx.fillText('DAILYGLOBEFACTS', BRANDING.x + 44, BRANDING.y + 6);
}

function drawHookSlide(ctx: CanvasRenderingContext2D, text: string): void {
  // Remove emoji and special chars that node-canvas can't render
  // Keep apostrophes and common punctuation
  const cleanText = text.replace(/[\u{1F600}-\u{1F9FF}]/gu, '').replace(/[^\w\s']/g, '').trim();

  // Auto-size headline to fit
  const maxWidth = SAFE_RIGHT - SAFE_LEFT;
  let fontSize = 80;
  ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;

  while (ctx.measureText(cleanText.toUpperCase()).width > maxWidth && fontSize > 40) {
    fontSize -= 4;
    ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;
  }

  // Split into lines if needed
  const words = cleanText.toUpperCase().split(' ');
  const lines: string[] = [];
  let currentLine = '';

  for (const word of words) {
    const testLine = currentLine ? currentLine + ' ' + word : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);

  // Draw lines centered
  const lineHeight = fontSize * 1.2;
  const totalHeight = lines.length * lineHeight;
  const startY = CENTER_Y - totalHeight / 2 + fontSize / 2;

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';

  lines.forEach((line, i) => {
    ctx.fillText(line, CENTER_X, startY + i * lineHeight);
  });

  // Swipe hint
  ctx.font = `24px ${FONT_FAMILY}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.fillText('SWIPE FOR MORE →', CENTER_X, CTA_Y);
}

function drawFactSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string | undefined, index: number): void {
  // Fact text
  ctx.font = `44px ${FONT_FAMILY}`;
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  wrapText(ctx, text, CENTER_X, CENTER_Y - 60, SAFE_RIGHT - SAFE_LEFT, 56);

  // Emphasis keyword
  if (emphasis) {
    ctx.font = `bold 64px ${FONT_FAMILY}`;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(emphasis, CENTER_X, CENTER_Y + 100);
  }
}

function drawCtaSlide(ctx: CanvasRenderingContext2D): void {
  ctx.font = `72px ${FONT_FAMILY}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('❤️', CENTER_X, CENTER_Y - 100);

  ctx.font = `bold 48px ${FONT_FAMILY}`;
  ctx.fillText('FOLLOW', CENTER_X, CENTER_Y);
  ctx.font = `bold 48px ${FONT_FAMILY}`;
  ctx.fillText('@DAILYGLOBEFACTS', CENTER_X, CENTER_Y + 60);

  ctx.font = `28px ${FONT_FAMILY}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('FOR MORE AMAZING FACTS', CENTER_X, CENTER_Y + 120);
}

function drawSlideCounter(ctx: CanvasRenderingContext2D, current: number, total: number): void {
  ctx.font = `20px ${FONT_FAMILY}`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.textAlign = 'right';
  ctx.fillText(`${current} / ${total}`, WIDTH - 60, HEIGHT - 40);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): void {
  const words = text.split(' ');
  let line = '';

  for (const word of words) {
    const testLine = line + word + ' ';
    const metrics = ctx.measureText(testLine);

    if (metrics.width > maxWidth && line !== '') {
      ctx.fillText(line.trim(), x, y);
      line = word + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }

  ctx.fillText(line.trim(), x, y);
}
