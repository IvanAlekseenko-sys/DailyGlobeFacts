import 'dotenv/config';
import { renderPhotoCarousel } from './src/modules/carousel/photo-renderer.js';
import * as fs from 'fs';

const slides = [
  { type: 'intro' as const, text: 'WHERE ROCKS GROW LIKE TREES', object: 'TSINGY DE BEMARAHA', photoQuery: 'Tsingy de Bemaraha Madagascar limestone pinnacles aerial' },
  { type: 'fact' as const, text: 'Sharp limestone pinnacles rise up to 70 meters, creating a maze of razor-sharp stone towers.', emphasis: 'A PLACE MADE OF STONE', object: 'TSINGY DE BEMARAHA', photoQuery: 'Tsingy Madagascar stone forest aerial view' },
  { type: 'fact' as const, text: 'The word tsingy means where one cannot walk barefoot — the stones cut through leather shoes.', emphasis: 'WHERE ONE CANNOT WALK', object: 'TSINGY DE BEMARAHA', photoQuery: 'Madagascar sifaka lemur wildlife' },
  { type: 'cta' as const, text: 'Follow for more!' },
];

async function main() {
  fs.mkdirSync('preview-v4', { recursive: true });
  console.log('Generating v4...');
  const bufs = await renderPhotoCarousel(slides, 'geography', 'Tsingy de Bemaraha');
  for (let i = 0; i < bufs.length; i++) {
    fs.writeFileSync(`preview-v4/slide_${i + 1}.png`, bufs[i]);
    console.log(`  ${i + 1}/${bufs.length} ${slides[i].type}`);
  }
  console.log('Done');
}
main().catch(console.error);
