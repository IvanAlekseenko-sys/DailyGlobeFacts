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

// Country map positions (Mercator-ish projection for 1080x1350 canvas)
const COUNTRIES: Record<string, { x: number; y: number; size?: number }> = {
  russia: { x: 750, y: 250, size: 1.2 },
  canada: { x: 280, y: 200, size: 1.1 },
  usa: { x: 250, y: 320 },
  china: { x: 800, y: 350 },
  brazil: { x: 350, y: 550 },
  australia: { x: 870, y: 600 },
  india: { x: 750, y: 420 },
  japan: { x: 920, y: 340, size: 0.7 },
  egypt: { x: 600, y: 400 },
  iceland: { x: 470, y: 170, size: 0.5 },
  norway: { x: 540, y: 170, size: 0.6 },
  sweden: { x: 560, y: 190, size: 0.6 },
  finland: { x: 590, y: 180, size: 0.6 },
  italy: { x: 560, y: 310, size: 0.5 },
  spain: { x: 500, y: 320, size: 0.6 },
  france: { x: 530, y: 290, size: 0.6 },
  uk: { x: 510, y: 230, size: 0.5 },
  germany: { x: 560, y: 260, size: 0.5 },
  thailand: { x: 810, y: 440, size: 0.5 },
  mexico: { x: 200, y: 400, size: 0.7 },
  argentina: { x: 320, y: 650, size: 0.8 },
  chile: { x: 290, y: 650, size: 0.6 },
  colombia: { x: 280, y: 460, size: 0.5 },
  peru: { x: 270, y: 510, size: 0.5 },
  algeria: { x: 530, y: 380, size: 0.8 },
  saudi_arabia: { x: 640, y: 400, size: 0.7 },
  iran: { x: 680, y: 360, size: 0.7 },
  turkey: { x: 630, y: 330, size: 0.6 },
  mongolia: { x: 800, y: 280, size: 0.7 },
  kazakhstan: { x: 720, y: 300, size: 0.8 },
  new_zealand: { x: 950, y: 680, size: 0.5 },
  south_africa: { x: 590, y: 620, size: 0.7 },
  nigeria: { x: 540, y: 450, size: 0.6 },
  kenya: { x: 620, y: 500, size: 0.5 },
  indonesia: { x: 840, y: 510, size: 0.8 },
  philippines: { x: 870, y: 440, size: 0.5 },
  malaysia: { x: 810, y: 490, size: 0.4 },
  vietnam: { x: 830, y: 430, size: 0.5 },
  pakistan: { x: 720, y: 380, size: 0.6 },
  greece: { x: 590, y: 340, size: 0.4 },
  portugal: { x: 480, y: 320, size: 0.4 },
  morocco: { x: 490, y: 370, size: 0.5 },
  malta: { x: 565, y: 335, size: 0.2 },
};

// Font helpers
const font = {
  hero: (s: number) => `800 ${s}px Montserrat, Arial, sans-serif`,
  body: (s: number) => `400 ${s}px Montserrat, Arial, sans-serif`,
  bold: (s: number) => `700 ${s}px Montserrat, Arial, sans-serif`,
  brand: '700 18px Montserrat, Arial, sans-serif',
  counter: '400 20px Montserrat, Arial, sans-serif',
  label: '700 14px Montserrat, Arial, sans-serif',
};

let bgTemplate: ReturnType<typeof loadImage> | null = null;

async function getBg(): Promise<ReturnType<typeof loadImage>> {
  if (!bgTemplate) bgTemplate = loadImage(path.join(process.cwd(), 'assets', 'templates', 'bg-template.png'));
  return bgTemplate;
}

// Text wrapping
function truncateToWords(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const truncated = text.substring(0, maxChars);
  const lastSpace = truncated.lastIndexOf(' ');
  return lastSpace > 0 ? truncated.substring(0, lastSpace) : truncated;
}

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

  // Fix orphan lines: if the last line has only 1 short word, merge with previous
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

  return lines;
}

// =================== VISUAL ELEMENTS ===================

// Draw highlighted country with glow effect
function drawCountryHighlight(ctx: CanvasRenderingContext2D, country: string, accent: string, radius: number = 30) {
  const key = country.toLowerCase().replace(/\s+/g, '_');
  const pos = COUNTRIES[key];
  if (!pos) return;

  const scale = pos.size || 1;
  const r = radius * scale;

  // Outer glow
  const glow = ctx.createRadialGradient(pos.x, pos.y, 0, pos.x, pos.y, r * 2);
  glow.addColorStop(0, accent);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.globalAlpha = 0.3;
  ctx.fillRect(pos.x - r * 2, pos.y - r * 2, r * 4, r * 4);

  // Middle ring
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.2;
  ctx.fill();

  // Inner dot
  ctx.globalAlpha = 1;
  ctx.beginPath();
  ctx.arc(pos.x, pos.y, r * 0.3, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();

  // Country label
  ctx.font = font.label;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.8;
  ctx.fillText(country.toUpperCase(), pos.x, pos.y + r * 0.3 + 18);
  ctx.globalAlpha = 1;
}

// Draw comparison line between two countries
function drawComparisonLine(ctx: CanvasRenderingContext2D, from: string, to: string, accent: string) {
  const fromKey = from.toLowerCase().replace(/\s+/g, '_');
  const toKey = to.toLowerCase().replace(/\s+/g, '_');
  const fromPos = COUNTRIES[fromKey];
  const toPos = COUNTRIES[toKey];
  if (!fromPos || !toPos) return;

  // Dashed line
  ctx.setLineDash([8, 8]);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.6;
  ctx.beginPath();
  ctx.moveTo(fromPos.x, fromPos.y);
  ctx.lineTo(toPos.x, toPos.y);
  ctx.stroke();
  ctx.setLineDash([]);

  // Arrow head
  const angle = Math.atan2(toPos.y - fromPos.y, toPos.x - fromPos.x);
  const arrowSize = 12;
  ctx.beginPath();
  ctx.moveTo(toPos.x, toPos.y);
  ctx.lineTo(
    toPos.x - arrowSize * Math.cos(angle - Math.PI / 6),
    toPos.y - arrowSize * Math.sin(angle - Math.PI / 6)
  );
  ctx.lineTo(
    toPos.x - arrowSize * Math.cos(angle + Math.PI / 6),
    toPos.y - arrowSize * Math.sin(angle + Math.PI / 6)
  );
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();

  ctx.globalAlpha = 1;
}

// Draw scale indicator (ruler-like)
function drawScaleIndicator(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, label: string, accent: string) {
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.6;

  // Main line
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width, y);
  ctx.stroke();

  // End caps
  ctx.beginPath();
  ctx.moveTo(x, y - 8);
  ctx.lineTo(x, y + 8);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + width, y - 8);
  ctx.lineTo(x + width, y + 8);
  ctx.stroke();

  // Label
  ctx.font = font.label;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.fillText(label, x + width / 2, y - 12);
  ctx.globalAlpha = 1;
}

// Draw number badge
function drawNumberBadge(ctx: CanvasRenderingContext2D, x: number, y: number, number: string, accent: string) {
  const padding = 16;
  ctx.font = font.bold(28);
  const textWidth = ctx.measureText(number).width;

  // Background pill
  ctx.fillStyle = accent;
  ctx.globalAlpha = 0.15;
  const rx = x - textWidth / 2 - padding;
  const ry = y - 20;
  const rw = textWidth + padding * 2;
  const rh = 40;
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 20);
  ctx.fill();

  // Text
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.fillText(number, x, y);
}

// Draw horizontal divider
function drawDivider(ctx: CanvasRenderingContext2D, y: number, accent: string) {
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1;
  ctx.globalAlpha = 0.3;
  ctx.beginPath();
  ctx.moveTo(SAFE_LEFT + 100, y);
  ctx.lineTo(SAFE_RIGHT - 100, y);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// =================== SLIDE TYPES ===================

type SlideType = 'hero' | 'stat' | 'split' | 'comparison';

function detectSlideType(text: string, emphasis: string | undefined, index: number): SlideType {
  if (!emphasis) return 'hero';
  const e = emphasis.toUpperCase();
  if (/\d/.test(e) && (e.includes('M') || e.includes('KM') || e.includes('°') || e.includes('%') || e.includes('YEARS'))) return 'stat';
  if (e.includes('THAN') || e.includes('VS') || e.includes('OLDER') || e.includes('LONGER') || e.includes('BIGGER') || e.includes('MORE')) return 'comparison';
  return index % 2 === 0 ? 'hero' : 'split';
}

// =================== MAIN RENDER ===================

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
    drawFactSlide(ctx, slide.text, slide.emphasis, accent, slideType, slideIndex, slide.object);
  }

  drawSlideCounter(ctx, slideIndex, totalSlides);
  return canvas.toBuffer('image/png');
}

// Draw object label (small text above headline)
function drawObjectLabel(ctx: CanvasRenderingContext2D, object: string, y: number, accent: string) {
  ctx.font = font.label;
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.globalAlpha = 0.9;
  ctx.fillText(object.toUpperCase(), CENTER_X, y);
  ctx.globalAlpha = 1;
}

// TYPE A: Hook — big headline + country highlight
function drawHookSlide(ctx: CanvasRenderingContext2D, text: string, accent: string) {
  const clean = text.replace(/[\u{1F600}-\u{1F9FF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/gu, '').trim().toUpperCase();

  let size = 76;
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

  // Swipe hint
  ctx.font = font.body(22);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillText('SWIPE FOR MORE \u2192', CENTER_X, HEIGHT - 80);
}

// TYPE B: Stat — big number + support + visual indicator
function drawStatSlide(ctx: CanvasRenderingContext2D, emphasis: string, support: string, accent: string, index: number, object?: string) {
  const heroText = truncateToWords(emphasis.toUpperCase(), 40);
  let heroSize = 88;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroH = heroLines.length * heroSize * 1.1;
  while (heroH > 250 && heroSize > 48) {
    heroSize -= 8;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroH = heroLines.length * heroSize * 1.1;
  }

  let supSize = 30;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, support, SAFE_WIDTH - 60);
  const supH = supLines.length * supSize * 1.4;

  const total = heroH + 50 + supH;
  const startY = (HEIGHT - total) / 2;

  // Object label
  if (object) {
    drawObjectLabel(ctx, object, startY - 10, accent);
  }

  // Visual: scale indicator below hero
  const indicatorY = startY + heroSize * 0.35 + heroH + 20;
  drawScaleIndicator(ctx, SAFE_LEFT + 100, indicatorY, SAFE_WIDTH - 200, heroText, accent);

  // Hero in accent color
  ctx.font = font.hero(heroSize);
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, CENTER_X, y); y += heroSize * 1.1; }

  // Support
  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  y += 50;
  for (const l of supLines) { ctx.fillText(l, CENTER_X, y); y += supSize * 1.4; }
}

// TYPE C: Split — hero left + support right + visual element
function drawSplitSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string, accent: string, index: number, object?: string) {
  const heroText = truncateToWords(emphasis.toUpperCase(), 40);
  let heroSize = 60;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH * 0.5);
  let heroH = heroLines.length * heroSize * 1.15;

  while (heroH > 350 && heroSize > 36) {
    heroSize -= 4;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH * 0.5);
    heroH = heroLines.length * heroSize * 1.15;
  }

  let supSize = 28;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, text, SAFE_WIDTH * 0.4);
  const supH = supLines.length * supSize * 1.4;

  const total = Math.max(heroH, supH);
  const startY = (HEIGHT - total) / 2;

  // Object label
  if (object) {
    drawObjectLabel(ctx, object, startY - 10, accent);
  }

  // Visual: number badge
  const badgeX = SAFE_LEFT + 60;
  const badgeY = startY - 20;
  drawNumberBadge(ctx, badgeX, badgeY, `${index}`, accent);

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

// TYPE D: Comparison — centered + comparison line
function drawComparisonSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string, accent: string, index: number, object?: string) {
  const heroText = truncateToWords(emphasis.toUpperCase(), 50);
  let heroSize = 64;
  ctx.font = font.hero(heroSize);
  let heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
  let heroH = heroLines.length * heroSize * 1.15;

  while (heroH > 300 && heroSize > 36) {
    heroSize -= 4;
    ctx.font = font.hero(heroSize);
    heroLines = wrapText(ctx, heroText, SAFE_WIDTH);
    heroH = heroLines.length * heroSize * 1.15;
  }

  let supSize = 28;
  ctx.font = font.body(supSize);
  const supLines = wrapText(ctx, text, SAFE_WIDTH - 80);
  const supH = supLines.length * supSize * 1.4;

  const total = heroH + 40 + supH;
  const startY = (HEIGHT - total) / 2;

  // Object label
  if (object) {
    drawObjectLabel(ctx, object, startY - 10, accent);
  }

  // Visual: divider
  drawDivider(ctx, startY - 10, accent);

  // Hero centered in accent
  ctx.font = font.hero(heroSize);
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  let y = startY + heroSize * 0.35;
  for (const l of heroLines) { ctx.fillText(l, CENTER_X, y); y += heroSize * 1.15; }

  // Support centered
  ctx.font = font.body(supSize);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  y += 40;
  for (const l of supLines) { ctx.fillText(l, CENTER_X, y); y += supSize * 1.4; }

  // Visual: divider below
  drawDivider(ctx, y + 10, accent);
}

// Fact dispatcher
function drawFactSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string | undefined, accent: string, type: SlideType, index: number, object?: string) {
  if (!emphasis) {
    drawHeroOnlySlide(ctx, text, accent);
    return;
  }
  switch (type) {
    case 'stat': drawStatSlide(ctx, emphasis, text, accent, index, object); break;
    case 'split': drawSplitSlide(ctx, text, emphasis, accent, index, object); break;
    case 'comparison': drawComparisonSlide(ctx, text, emphasis, accent, index, object); break;
    default: drawHeroPlusSupportSlide(ctx, text, emphasis, accent, object);
  }
}

// Hero + Support (default)
function drawHeroPlusSupportSlide(ctx: CanvasRenderingContext2D, text: string, emphasis: string, accent: string, object?: string) {
  const heroText = truncateToWords(emphasis.toUpperCase(), 40);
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

  // Object label
  if (object) {
    drawObjectLabel(ctx, object, startY - 10, accent);
  }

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
  const clean = truncateToWords(text.toUpperCase(), 50);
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

// CTA — minimal with visual
function drawCtaSlide(ctx: CanvasRenderingContext2D, accent: string) {
  const cy = HEIGHT / 2 - 40;

  // Visual: heart icon
  ctx.font = '80px Arial';
  ctx.fillStyle = accent;
  ctx.textAlign = 'center';
  ctx.fillText('\u2764\uFE0F', CENTER_X, cy - 80);

  ctx.font = font.hero(48);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('FOLLOW', CENTER_X, cy);

  ctx.font = font.hero(40);
  ctx.fillStyle = accent;
  ctx.fillText('DAILY GLOBE FACTS', CENTER_X, cy + 65);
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
