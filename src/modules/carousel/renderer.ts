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

// Layout zones (fixed grid)
const ZONES = {
  branding: { top: 60, height: 40 },
  content: { top: 200, bottom: 1150, height: 950 },
  slideCounter: { bottom: 60, height: 30 },
};

const SAFE_MARGIN = 80;
const SAFE_LEFT = SAFE_MARGIN;
const SAFE_RIGHT = WIDTH - SAFE_MARGIN;
const SAFE_WIDTH = SAFE_RIGHT - SAFE_LEFT;
const CENTER_X = WIDTH / 2;

// Font definitions
const FONTS = {
  hook: (size: number) => `800 ${size}px Montserrat, Arial, sans-serif`,
  body: (size: number) => `400 ${size}px Montserrat, Arial, sans-serif`,
  emphasis: (size: number) => `700 ${size}px Montserrat, Arial, sans-serif`,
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

// Text measurement helpers
function measureText(ctx: CanvasRenderingContext2D, text: string, font: string): { width: number; height: number; lines: number } {
  ctx.font = font;
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';

  for (const word of words) {
    const testLine = line + word + ' ';
    if (ctx.measureText(testLine).width > SAFE_WIDTH && line !== '') {
      lines.push(line.trim());
      line = word + ' ';
    } else {
      line = testLine;
    }
  }
  if (line.trim()) lines.push(line.trim());

  const lineHeight = parseInt(font) * 1.3;
  return {
    width: Math.max(...lines.map(l => { ctx.font = font; return ctx.measureText(l).width; })),
    height: lines.length * lineHeight,
    lines: lines.length,
  };
}

function checkOverlap(a: { top: number; bottom: number }, b: { top: number; bottom: number }): boolean {
  return a.top < b.bottom && b.top < a.bottom;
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
  // Clean text - strip emoji, keep apostrophes and dashes
  const cleanText = text.replace(/[\u{1F600}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim();
  const upperText = cleanText.toUpperCase();

  // Find optimal font size that fits in content zone
  let fontSize = 72;
  let textMetrics = measureText(ctx, upperText, FONTS.hook(fontSize));

  while (textMetrics.height > ZONES.content.height - 100 && fontSize > 36) {
    fontSize -= 4;
    textMetrics = measureText(ctx, upperText, FONTS.hook(fontSize));
  }

  // Center vertically in content zone
  const contentCenter = ZONES.content.top + ZONES.content.height / 2;
  const startY = contentCenter - textMetrics.height / 2 + fontSize * 0.4;

  ctx.font = FONTS.hook(fontSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';

  // Draw lines
  const words = upperText.split(' ');
  let line = '';
  let y = startY;

  for (const word of words) {
    const testLine = line + word + ' ';
    if (ctx.measureText(testLine).width > SAFE_WIDTH && line !== '') {
      ctx.fillText(line.trim(), CENTER_X, y);
      line = word + ' ';
      y += fontSize * 1.3;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), CENTER_X, y);

  // Swipe hint at bottom
  ctx.font = FONTS.body(24);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('SWIPE FOR MORE \u2192', CENTER_X, HEIGHT - 100);
}

function drawFactSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string | undefined): void {
  // Calculate sizes for both blocks
  const bodyFontSize = 42;
  const bodyMetrics = measureText(ctx, text, FONTS.body(bodyFontSize));

  // Truncate text if too long (max 3 lines)
  let displayText = text;
  let displayMetrics = bodyMetrics;
  if (bodyMetrics.lines > 3) {
    const words = text.split(' ');
    const truncated = words.slice(0, 15).join(' ');
    displayText = truncated + (words.length > 15 ? '...' : '');
    displayMetrics = measureText(ctx, displayText, FONTS.body(bodyFontSize));
  }

  // Calculate emphasis size and position
  let emphasisText = '';
  let emphasisFontSize = 56;
  let emphasisMetrics = { height: 0, width: 0 };

  if (emphasis) {
    emphasisText = emphasis.toUpperCase().substring(0, 30); // Limit length
    emphasisFontSize = 56;
    emphasisMetrics = measureText(ctx, emphasisText, FONTS.emphasis(emphasisFontSize));

    // Reduce if emphasis is too long
    while (emphasisMetrics.width > SAFE_WIDTH && emphasisFontSize > 32) {
      emphasisFontSize -= 4;
      emphasisMetrics = measureText(ctx, emphasisText, FONTS.emphasis(emphasisFontSize));
    }
  }

  // Calculate total content height
  const gap = emphasisText ? 40 : 0;
  const totalHeight = displayMetrics.height + gap + emphasisMetrics.height;

  // Position in content zone
  const contentCenter = ZONES.content.top + ZONES.content.height / 2;
  let bodyY = contentCenter - totalHeight / 2 + displayMetrics.height * 0.4;
  let emphasisY = bodyY + displayMetrics.height / 2 + gap + emphasisMetrics.height * 0.4;

  // Check for overlap with slide counter zone
  const counterZone = HEIGHT - ZONES.slideCounter.bottom - ZONES.slideCounter.height;
  if (emphasisY + emphasisMetrics.height / 2 > counterZone - 20) {
    const overlap = (emphasisY + emphasisMetrics.height / 2) - (counterZone - 20);
    bodyY -= overlap;
    emphasisY -= overlap;
  }

  // Draw body text
  ctx.font = FONTS.body(bodyFontSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  wrapText(ctx, displayText, CENTER_X, bodyY, SAFE_WIDTH, bodyFontSize * 1.3);

  // Draw emphasis
  if (emphasisText) {
    ctx.font = FONTS.emphasis(emphasisFontSize);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(emphasisText, CENTER_X, emphasisY);
  }
}

function drawCtaSlide(ctx: CanvasRenderingContext2D): void {
  const contentCenter = ZONES.content.top + ZONES.content.height / 2;

  // Heart
  ctx.font = FONTS.body(72);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('\u2764\uFE0F', CENTER_X, contentCenter - 120);

  // FOLLOW
  ctx.font = FONTS.hook(48);
  ctx.fillText('FOLLOW', CENTER_X, contentCenter);

  // @DAILYGLOBEFACTS
  ctx.font = FONTS.hook(48);
  ctx.fillText('@DAILYGLOBEFACTS', CENTER_X, contentCenter + 65);

  // Subtitle
  ctx.font = FONTS.body(28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.fillText('FOR MORE AMAZING FACTS', CENTER_X, contentCenter + 130);
}

function drawSlideCounter(ctx: CanvasRenderingContext2D, current: number, total: number): void {
  ctx.font = FONTS.counter;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.textAlign = 'right';
  ctx.fillText(`${current} / ${total}`, WIDTH - SAFE_MARGIN, HEIGHT - ZONES.slideCounter.bottom);
}

function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number): void {
  const words = text.split(' ');
  let line = '';

  for (const word of words) {
    const testLine = line + word + ' ';
    if (ctx.measureText(testLine).width > maxWidth && line !== '') {
      ctx.fillText(line.trim(), x, y);
      line = word + ' ';
      y += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, y);
}

// Validation function for prompts
export function validateSlideContent(text: string, emphasis?: string): { valid: boolean; issues: string[] } {
  const issues: string[] = [];

  // Check text length
  const words = text.split(' ');
  if (words.length > 15) {
    issues.push(`Text too long: ${words.length} words (max 15)`);
  }

  // Check line count (approximate)
  const estimatedLines = Math.ceil(text.length / 40); // ~40 chars per line
  if (estimatedLines > 3) {
    issues.push(`Too many lines: ~${estimatedLines} (max 3)`);
  }

  // Check emphasis length
  if (emphasis) {
    const emphasisWords = emphasis.split(' ');
    if (emphasisWords.length > 4) {
      issues.push(`Emphasis too long: ${emphasisWords.length} words (max 4)`);
    }
    if (emphasis.length > 25) {
      issues.push(`Emphasis too long: ${emphasis.length} chars (max 25)`);
    }
  }

  return { valid: issues.length === 0, issues };
}
