import * as fs from 'fs';
import * as path from 'path';
import { createCanvas } from 'canvas';
import { logger } from '../../utils/logger.js';

export const CACHE_DIR = path.join(process.cwd(), 'assets', 'cache', 'pexels');
const WIDTH = 1080;
const HEIGHT = 1350;

export interface PexelsPhoto {
  id: number;
  url: string;
  photographer: string;
  photographerUrl: string;
  alt: string;
  width: number;
  height: number;
  src: {
    original: string;
    large2x: string;
    large: string;
    medium: string;
    small: string;
  };
}

export interface PexelsSearchResult {
  photos: PexelsPhoto[];
  total: number;
  total_pages: number;
}

class ImageService {
  private apiKey: string;
  private baseUrl = 'https://api.pexels.com/v1';

  constructor() {
    this.apiKey = process.env.PEXELS_API_KEY || '';
    if (!this.apiKey) {
      logger.warn('PEXELS_API_KEY not set — photo fetch will fail');
    }
    if (!fs.existsSync(CACHE_DIR)) {
      fs.mkdirSync(CACHE_DIR, { recursive: true });
    }
  }

  async searchPhotos(query: string, count: number = 5): Promise<PexelsPhoto[]> {
    if (!this.apiKey) return [];

    const url = `${this.baseUrl}/search?query=${encodeURIComponent(query)}&per_page=${count}&orientation=portrait&size=large`;
    const res = await fetch(url, {
      headers: { Authorization: this.apiKey },
    });

    if (!res.ok) {
      logger.error({ status: res.status, statusText: res.statusText }, 'Pexels search failed');
      return [];
    }

    const data = await res.json() as PexelsSearchResult;
    return data.photos;
  }

  async downloadPhoto(photo: PexelsPhoto): Promise<string> {
    const fileName = `pexels_${photo.id}.jpg`;
    const filePath = path.join(CACHE_DIR, fileName);

    if (fs.existsSync(filePath)) {
      return filePath;
    }

    const res = await fetch(photo.src.large2x);
    if (!res.ok) throw new Error(`Failed to download photo ${photo.id}: ${res.status}`);

    const buffer = Buffer.from(await res.arrayBuffer());
    fs.writeFileSync(filePath, buffer);
    return filePath;
  }
}

const EXCLUDED_PATTERNS = [
  /airplane|aircraft|window view|wing|cockpit/i,
  /selfie|portrait|headshot|face close/i,
  /interior|car interior|dashboard|steering/i,
  /tourist|crowd|group photo/i,
  /road sign|traffic|parking lot/i,
  /stock photo|watermark|shutterstock/i,
];

export function isPhotoRelevant(photo: PexelsPhoto): boolean {
  const text = `${photo.alt || ''} ${photo.url || ''}`;
  return !EXCLUDED_PATTERNS.some(p => p.test(text));
}

export const imageService = new ImageService();

export async function addGradientOverlay(imagePath: string, bottomBias: boolean = true): Promise<Buffer> {
  const { loadImage } = await import('canvas');
  const img = await loadImage(imagePath);

  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  // Crop to 4:5 with bottom bias to reduce sky
  const srcAspect = img.width / img.height;
  const tgtAspect = WIDTH / HEIGHT;
  let sx = 0, sy = 0, sw = img.width, sh = img.height;
  if (srcAspect > tgtAspect) {
    sw = Math.round(img.height * tgtAspect);
    sx = Math.round((img.width - sw) / 2);
  } else {
    sh = Math.round(img.width / tgtAspect);
    if (bottomBias) {
      const maxSy = img.height - sh;
      sy = Math.min(Math.round(maxSy * 0.65), maxSy);
    } else {
      sy = Math.round((img.height - sh) / 2);
    }
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, WIDTH, HEIGHT);

  // Top gradient
  const topGrad = ctx.createLinearGradient(0, 0, 0, 350);
  topGrad.addColorStop(0, 'rgba(0,0,0,0.7)');
  topGrad.addColorStop(0.5, 'rgba(0,0,0,0.3)');
  topGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = topGrad;
  ctx.fillRect(0, 0, WIDTH, 350);

  // Bottom gradient
  const botGrad = ctx.createLinearGradient(0, HEIGHT - 500, 0, HEIGHT);
  botGrad.addColorStop(0, 'rgba(0,0,0,0)');
  botGrad.addColorStop(0.4, 'rgba(0,0,0,0.4)');
  botGrad.addColorStop(1, 'rgba(0,0,0,0.85)');
  ctx.fillStyle = botGrad;
  ctx.fillRect(0, HEIGHT - 500, WIDTH, 500);

  // Center text area
  const midGrad = ctx.createLinearGradient(0, 350, 0, HEIGHT - 500);
  midGrad.addColorStop(0, 'rgba(0,0,0,0)');
  midGrad.addColorStop(0.3, 'rgba(0,0,0,0.25)');
  midGrad.addColorStop(0.7, 'rgba(0,0,0,0.25)');
  midGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = midGrad;
  ctx.fillRect(0, 350, WIDTH, HEIGHT - 850);

  return canvas.toBuffer('image/png');
}

export function enrichSearchQuery(query: string, category: string): string {
  const q = query.toLowerCase();

  if (/landscape|aerial|panorama|mountain|desert|ocean|lake|forest|volcano|canyon|spring|pool|hot|geyser|salt|mining/i.test(q)) {
    return q;
  }
  if (/triangle|basin|region|zone|area|depression/i.test(q)) {
    return `${q} desert landscape`;
  }
  if (/people|tribe|culture|community|worker|miner/i.test(q)) {
    return `${q} traditional africa`;
  }
  if (category === 'geography' || category === 'records') return `${q} landscape aerial`;
  if (category === 'history') return `${q} ruins ancient`;
  if (category === 'culture') return `${q} traditional culture`;
  return `${q} landscape`;
}
