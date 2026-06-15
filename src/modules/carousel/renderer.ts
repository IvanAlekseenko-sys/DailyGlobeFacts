import { createCanvas, Canvas, CanvasRenderingContext2D } from 'canvas';
import { SlideContent } from '../content/content.types.js';
import { logger } from '../../utils/logger.js';

const WIDTH = 1080;
const HEIGHT = 1080;

interface TextStyle {
  font: string;
  color: string;
  align: string;
  maxWidth: number;
}

const STYLES = {
  intro: {
    headline: { font: 'bold 64px Arial', color: '#FFFFFF', align: 'center', maxWidth: 900 },
    subtitle: { font: '32px Arial', color: '#CCCCCC', align: 'center', maxWidth: 800 },
  },
  fact: {
    text: { font: '42px Arial', color: '#FFFFFF', align: 'center', maxWidth: 850 },
    emphasis: { font: 'bold 48px Arial', color: '#FFD700', align: 'center', maxWidth: 850 },
  },
  cta: {
    text: { font: 'bold 48px Arial', color: '#FFFFFF', align: 'center', maxWidth: 800 },
    handle: { font: '36px Arial', color: '#1DA1F2', align: 'center', maxWidth: 800 },
  },
};

const GRADIENTS: Record<string, string[]> = {
  geography: ['#1a5276', '#2e86c1'],
  history: ['#7d3c98', '#a569bd'],
  culture: ['#117a65', '#1abc9c'],
  economy: ['#b7950b', '#f1c40f'],
  science: ['#1b4f72', '#5dade2'],
  demography: ['#922b21', '#e74c3c'],
  records: ['#784212', '#e67e22'],
  other: ['#2c3e50', '#34495e'],
};

export function renderSlide(slide: SlideContent, category: string, slideIndex: number, totalSlides: number): Buffer {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  const gradient = GRADIENTS[category] || GRADIENTS.other;
  drawBackground(ctx, gradient);

  switch (slide.type) {
    case 'intro':
      drawIntroSlide(ctx, slide, totalSlides);
      break;
    case 'fact':
      drawFactSlide(ctx, slide, slideIndex, totalSlides);
      break;
    case 'cta':
      drawCtaSlide(ctx, slide, totalSlides);
      break;
  }

  drawSlideCounter(ctx, slideIndex, totalSlides);
  drawBranding(ctx);

  return canvas.toBuffer('image/png');
}

function drawBackground(ctx: CanvasRenderingContext2D, colors: string[]): void {
  const gradient = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  gradient.addColorStop(0, colors[0]);
  gradient.addColorStop(1, colors[1]);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
}

function drawIntroSlide(ctx: CanvasRenderingContext2D, slide: SlideContent, totalSlides: number): void {
  const style = STYLES.intro;

  // Country emoji or globe icon
  ctx.font = '120px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('🌍', WIDTH / 2, 350);

  // Headline
  ctx.font = style.headline.font;
  ctx.fillStyle = style.headline.color;
  ctx.textAlign = style.headline.align as any;
  wrapText(ctx, slide.text, WIDTH / 2, 520, style.headline.maxWidth, 80);

  // Subtitle
  ctx.font = style.subtitle.font;
  ctx.fillStyle = style.subtitle.color;
  ctx.textAlign = style.subtitle.align as any;
  ctx.fillText('Swipe for more facts →', WIDTH / 2, 750);
}

function drawFactSlide(ctx: CanvasRenderingContext2D, slide: SlideContent, slideIndex: number, totalSlides: number): void {
  const style = STYLES.fact;

  // Fact number badge
  ctx.font = 'bold 24px Arial';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
  ctx.textAlign = 'center';
  ctx.fillText(`FACT ${slideIndex}`, WIDTH / 2, 150);

  // Main text
  ctx.font = style.text.font;
  ctx.fillStyle = style.text.color;
  ctx.textAlign = style.text.align as any;
  wrapText(ctx, slide.text, WIDTH / 2, 500, style.text.maxWidth, 60);

  // Emphasis keyword (if present)
  if (slide.emphasis) {
    ctx.font = style.emphasis.font;
    ctx.fillStyle = style.emphasis.color;
    ctx.textAlign = style.emphasis.align as any;
    ctx.fillText(slide.emphasis, WIDTH / 2, 800);
  }
}

function drawCtaSlide(ctx: CanvasRenderingContext2D, slide: SlideContent, totalSlides: number): void {
  const style = STYLES.cta;

  // Heart icon
  ctx.font = '100px Arial';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('❤️', WIDTH / 2, 380);

  // CTA text
  ctx.font = style.text.font;
  ctx.fillStyle = style.text.color;
  ctx.textAlign = style.text.align as any;
  wrapText(ctx, slide.text, WIDTH / 2, 550, style.text.maxWidth, 70);

  // Handle
  ctx.font = style.handle.font;
  ctx.fillStyle = style.handle.color;
  ctx.textAlign = style.handle.align as any;
  ctx.fillText('@DailyGlobeFacts', WIDTH / 2, 720);
}

function drawSlideCounter(ctx: CanvasRenderingContext2D, current: number, total: number): void {
  ctx.font = '24px Arial';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.textAlign = 'right';
  ctx.fillText(`${current} / ${total}`, WIDTH - 40, HEIGHT - 40);
}

function drawBranding(ctx: CanvasRenderingContext2D): void {
  ctx.font = '20px Arial';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.textAlign = 'left';
  ctx.fillText('DailyGlobeFacts', 40, HEIGHT - 40);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): void {
  const words = text.split(' ');
  let line = '';
  let testLine = '';

  for (const word of words) {
    testLine = line + word + ' ';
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
