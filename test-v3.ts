import 'dotenv/config';
import { renderPhotoCarousel } from './src/modules/carousel/photo-renderer.js';
import * as fs from 'fs';

const slides = [
  { type: 'intro' as const, text: 'THE ROOF OF THE WORLD', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest summit snow peak mountain' },
  { type: 'fact' as const, text: 'At 8,849 meters, Everest summit is the highest point on Earth.', emphasis: '8,849 METERS HIGH', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest summit altitude snow mountain' },
  { type: 'fact' as const, text: 'Over 300 people have died on Everest.', emphasis: '300+ LIVES LOST', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest climbing expedition base camp tents' },
  { type: 'cta' as const, text: 'Follow for more!' },
];

async function main() {
  fs.mkdirSync('preview-v3', { recursive: true });
  console.log('Generating v3 polish test...');
  const bufs = await renderPhotoCarousel(slides, 'geography', 'Mount Everest');
  for (let i = 0; i < bufs.length; i++) {
    fs.writeFileSync(`preview-v3/slide_${i + 1}.png`, bufs[i]);
    console.log(`  ${i + 1}/${bufs.length} ${slides[i].type}`);
  }
  console.log('Done');
}
main().catch(console.error);
