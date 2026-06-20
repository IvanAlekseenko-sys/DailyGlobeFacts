import { createCanvas, loadImage, CanvasRenderingContext2D, registerFont } from 'canvas';
import { SlideContent } from '../content/content.types.js';
import * as fs from 'fs';
import * as path from 'path';

const WIDTH = 1080;
const HEIGHT = 1350;

// Register fonts
const fontsDir = path.join(process.cwd(), 'assets', 'fonts');
registerFont(path.join(fontsDir, 'Montserrat-ExtraBold.ttf'), { family: 'Montserrat', weight: '800' });
registerFont(path.join(fontsDir, 'Montserrat-Bold.ttf'), { family: 'Montserrat', weight: '700' });
registerFont(path.join(fontsDir, 'Montserrat-Regular.ttf'), { family: 'Montserrat', weight: '400' });

// Layout
const SAFE_MARGIN = 80;
const SAFE_LEFT = SAFE_MARGIN;
const SAFE_RIGHT = WIDTH - SAFE_MARGIN;
const SAFE_WIDTH = SAFE_RIGHT - SAFE_LEFT;
const CENTER_X = WIDTH / 2;

// Accent colors
const ACCENT: Record<string, string> = {
  geography: '#4FC3F7',
  history: '#FFB74D',
  culture: '#81C784',
  economy: '#FFD54F',
  science: '#CE93D8',
  demography: '#EF9A9A',
  records: '#FF8A65',
  other: '#4FC3F7',
};

// Country coordinates on 1080x1350 map (approximate Mercator)
const COUNTRY_COORDS: Record<string, { x: number; y: number }> = {
  russia: { x: 750, y: 250 },
  canada: { x: 280, y: 200 },
  usa: { x: 250, y: 320 },
  china: { x: 800, y: 350 },
  brazil: { x: 350, y: 550 },
  australia: { x: 870, y: 600 },
  india: { x: 750, y: 420 },
  japan: { x: 920, y: 340 },
  germany: { x: 560, y: 260 },
  uk: { x: 510, y: 230 },
  france: { x: 530, y: 290 },
  egypt: { x: 600, y: 400 },
  south_africa: { x: 590, y: 620 },
  mexico: { x: 200, y: 400 },
  argentina: { x: 320, y: 650 },
  iceland: { x: 470, y: 170 },
  norway: { x: 540, y: 170 },
  sweden: { x: 560, y: 190 },
  finland: { x: 590, y: 180 },
  italy: { x: 560, y: 310 },
  spain: { x: 500, y: 320 },
  portugal: { x: 480, y: 320 },
  greece: { x: 590, y: 340 },
  turkey: { x: 630, y: 330 },
  iran: { x: 680, y: 360 },
  saudi_arabia: { x: 640, y: 400 },
  thailand: { x: 810, y: 440 },
  vietnam: { x: 830, y: 430 },
  indonesia: { x: 840, y: 510 },
  philippines: { x: 870, y: 440 },
  malaysia: { x: 810, y: 490 },
  new_zealand: { x: 950, y: 680 },
  chile: { x: 290, y: 650 },
  colombia: { x: 280, y: 460 },
  peru: { x: 270, y: 510 },
  mongolia: { x: 800, y: 280 },
  kazakhstan: { x: 720, y: 300 },
  pakistan: { x: 720, y: 380 },
  algeria: { x: 530, y: 380 },
  morocco: { x: 490, y: 370 },
  nigeria: { x: 540, y: 450 },
  kenya: { x: 620, y: 500 },
  ethiopia: { x: 630, y: 460 },
  madagascar: { x: 650, y: 590 },
  malta: { x: 565, y: 330 },
};

// Font helpers
const font = {
  hero: (s: number) => `800 ${s}px Montserrat, Arial, sans-serif`,
  body: (s: number) => `400 ${s}px Montserrat, Arial, sans-serif`,
  bold: (s: number) => `700 ${s}px Montserrat, Arial, sans-serif`,
  brand: '700 18px Montserrat, Arial, sans-serif',
  counter: '400 20px Montserrat, Arial, sans-serif',
};

let bgTemplate: ReturnType<typeof loadImage> | null = null;

async function getBg(): Promise<ReturnType<typeof loadImage>> {
  if (!bgTemplate) bgTemplate = loadImage(path.join(process.cwd(), 'assets', 'templates', 'bg-template.png'));
  return bgTemplate;
}

// Slide type determination
type SlideType = 'hero' | 'stat' | 'split' | 'comparison';

function detectSlideType(text: string, emphasis: string | undefined, index: number): SlideType {
  if (!emphasis) return 'hero';
  const e = emphasis.toUpperCase();
  if (/\d/.test(e) && (e.includes('M') || e.includes('KM') || e.includes('°') || e.includes('%') || e.includes('YEARS'))) return 'stat';
  if (e.includes('THAN') || e.includes('VS') || e.includes('OLDER') || e.includes('LONGER') || e.includes('BIGGER') || e.includes('MORE')) return 'comparison';
  // Alternate hero/split for variety
  return index % 2 === 0 ? 'hero' : 'split';
}

// Text wrapping
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line + word + ' ';
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line.trim());
      line = word + ' ';
    } else {
      line = test;
    }
  }
  if (line.trim()) lines.push(line.trim());
  return lines;
}

// Draw country marker on map
function drawCountryMarker(ctx: CanvasRenderingContext2D, country: string, accent: string) {
  const key = country.toLowerCase().replace(/\s+/g, '_');
  const pos = COUNTRY_COORDS[key];
  if (!pos) return;

  // Glowing dot
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 20, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.15;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 10, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.4;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(pos.x, pos.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 1;
  ctx.fill();
}

// Main render
export async function renderSlide(slide: SlideContent, category: string, slideIndex: number, totalSlides: number): Promise<Buffer> {
  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  const bg = await getBg();
  ctx.drawImage(bg, 0, 0, WIDTH, HEIGHT);

  const accent = ACCENT[category] || ACCENT.other;

  if (slide.type === 'intro') {
    drawHookSlide(ctx, slide.text, accent);
  } else if (slide.type === 'cta') {
    drawCtaSlide(ctx, accent);
  } else {
    const slideType = detectSlideType(slide.text, slide.emphasis, slideIndex);
    drawFactSlide(ctx, slide.text, slide.emphasis, accent, slideType);
  }

  drawSlideCounter(ctx, slideIndex, totalSlides);
  return canvas.toBuffer('image/png');
}

// TYPE A: Hook — big centered headline
function drawHookSlide(ctx: CanvasRenderingContext2D, text: string, accent: string) {
  const clean = text.replace(/[\u{1F600}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim().toUpperCase();

  let size = 80;
  ctx.font = font.hero(size);
  let lines = wrapText(ctx, clean, SAFE_WIDTH);
  let h = lines.length * size * 1.15;

  while (h > 400 && size > 40) {
    size -= 4;
    ctx.font = font.hero(size);
    lines = wrapText(ctx, clean, SAFE_WIDTH);
    h = lines.length * size * 1.15;
  }

  const y = (HEIGHT - h) / 2 + size * 0.35;
  ctx.font = font.hero(size);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  let cy = y;
  for (const l of lines) { ctx.fillText(l, CENTER_X, cy); cy += size * 1.15; }

  // Subtle swipe hint
  ctx.font = font.body(22);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillText('SWIPE FOR MORE \u2192', CENTER_X, HEIGHT - 80);
}

// TYPE B: Stat — big number accent + support
function drawStatSlide(ctx: CanvasRenderingContext2D, emphasis: string, support: string, accent: string) {
  const heroText = emphasis.toUpperCase().substring(0, 30);
  let heroSize = 96;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroH = heroLines.length * heroSize * 1.1;

  while (heroH > 300 && heroSize > 48) {
    heroSize -= 8;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroH = heroLines.length * heroSize * 1.1;
  }

  // Support
  let supSize = 32;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, support, SAFE_WIDTH - 60);
  const supH = supLines.length * supSize * 1.4;

  const total = heroH + 40 + supH;
  const startY = (HEIGHT - total) / 2;

  // Hero in accent color
  ctx.font = font.hero(heroSize);
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, CENTER_X, y); y += heroSize * 1.1; }

  // Support
  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  y += 40;
  for (const l of supLines) { ctx.fillText(l, CENTER_X, y); y += supSize * 1.4; }
}

// TYPE C: Split — hero left, support right
function drawSplitSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string, accent: string) {
  const heroText = emphasis.toUpperCase().substring(0, 25);
  let heroSize = 64;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH * 0.55);
  let heroH = heroLines.length * heroSize * 1.15;

  while (heroH > 350 && heroSize > 36) {
    heroSize -= 4;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH * 0.55);
    heroH = heroLines.length * heroSize * 1.15;
  }

  let supSize = 30;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, text, SAFE_WIDTH * 0.4);
  const supH = supLines.length * supSize * 1.4;

  const total = Math.max(heroH, supH);
  const startY = (HEIGHT - total) / 2;

  // Hero left
  ctx.font = font.hero(heroSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, SAFE_LEFT, y); y += heroSize * 1.15; }

  // Support right
  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'right';
  y = startY + supSize * 0.35;
  for (const l of supLines) { ctx.fillText(l, SAFE_RIGHT, y); y += supSize * 1.4; }
}

// TYPE D: Comparison — centered
function drawComparisonSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string, accent: string) {
  const heroText = emphasis.toUpperCase().substring(0, 40);
  let heroSize = 68;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroH = heroLines.length * heroSize * 1.15;

  while (heroH > 350 && heroSize > 36) {
    heroSize -= 4;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroH = heroLines.length * heroSize * 1.15;
  }

  let supSize = 30;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, text, SAFE_WIDTH - 80);
  const supH = supLines.length * supSize * 1.4;

  const total = heroH + 30 + supH;
  const startY = (HEIGHT - total) / 2;

  // Hero centered
  ctx.font = font.hero(heroSize);
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, CENTER_X, y); y += heroSize * 1.15; }

  // Support centered
  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  y += 30;
  for (const l of supLines) { ctx.fillText(l, CENTER_X, y); y += supSize * 1.4; }
}

// Fact dispatcher
function drawFactSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string | undefined, accent: string, type: SlideType) {
  if (!emphasis) {
    // No emphasis — just hero text
    drawHeroOnlySlide(ctx, text, accent);
    return;
  }
  switch (type) {
    case 'stat': drawStatSlide(ctx, emphasis, text, accent); break;
    case 'split': drawSplitSlide(ctx, text, emphasis, accent); break;
    case 'comparison': drawComparisonSlide(ctx, text, emphasis, accent); break;
    default: drawHeroPlusSupportSlide(ctx, text, emphasis, accent);
  }
}

// Hero + Support (default)
function drawHeroPlusSupportSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string, accent: string) {
  const heroText = emphasis.toUpperCase().substring(0, 30);
  let heroSize = 72;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroH = heroLines.length * heroSize * 1.15;

  while (heroH > 300 && heroSize > 40) {
    heroSize -= 4;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroH = heroLines.length * heroSize * 1.15;
  }

  let supSize = 34;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, text, SAFE_WIDTH - 40);
  const supH = supLines.length * supSize * 1.4;

  const total = heroH + 40 + supH;
  const startY = (HEIGHT - total) / 2;

  ctx.font = font.hero(heroSize);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, CENTER_X, y); y += heroSize * 1.15; }

  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  y += 40;
  for (const l of supLines) { ctx.fillText(l, CENTER_X, y); y += supSize * 1.4; }
}

// Hero only
function drawHeroOnlySlide(ctx: CanvasRenderingContext2D, text: string, accent: string) {
  const clean = text.toUpperCase().substring(0, 40);
  let size = 72;
  ctx.font = font.hero(size);
  let lines = wrapText(ctx, clean, SAFE_WIDTH);
  let h = lines.length * size * 1.15;

  while (h > 400 && size > 36) {
    size -= 4;
    ctx.font = font.hero(size);
    lines = wrapText(ctx, clean, SAFE_WIDTH);
    h = lines.length * size * 1.15;
  }

  const y = (HEIGHT - h) / 2 + size * 0.35;
  ctx.font = font.hero(size);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  let cy = y;
  for (const l of lines) { ctx.fillText(l, CENTER_X, cy); cy += size * 1.15; }
}

// CTA — minimal
function drawCtaSlide(ctx: CanvasRenderingContext2D, accent: string) {
  const cy = HEIGHT / 2 - 40;

  ctx.font = font.hero(48);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.fillText('FOLLOW', CENTER_X, cy);

  ctx.font = font.hero(48);
  ctx.fillStyle = accent;
  ctx.fillText('@DAILYGLOBEFACTS', CENTER_X, cy + 65);
}

function drawSlideCounter(ctx: CanvasRenderingContext2D, current: number, total: number) {
  ctx.font = font.counter;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.textAlign = 'right';
  ctx.fillText(`${current}/${total}`, WIDTH - SAFE_MARGIN, HEIGHT - 60);
}

// Validation
export function validateCarouselQuality(slides: SlideContent[]): { score: number; issues: string[] } {
  let score = 0;
  const issues: string[] = [];

  const emphases = slides.filter(s => s.type === 'fact').map(s => s.emphasis || '');
  const unique = new Set(emphases);
  if (unique.size >= emphases.length * 0.8) score += 25; else issues.push('Repetitive emphasis');

  if (slides.some(s => s.emphasis && /\d/.test(s.emphasis))) score += 25; else issues.push('No numbers');
  if (slides.some(s => s.emphasis && /THAN|OLDER|LONGER|BIGGER/i.test(s.emphasis))) score += 25; else issues.push('No comparisons');
  if (!slides.some(s => s.type === 'fact' && s.text && s.text.split(' ').length > 20)) score += 25; else issues.push('Text too long');

  return { score, issues };
}
