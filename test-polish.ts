import 'dotenv/config';
import { renderPhotoCarousel } from './src/modules/carousel/photo-renderer.js';
import * as fs from 'fs';

const EVEREST = {
  topic: 'Mount Everest',
  country: 'Nepal',
  category: 'geography',
  slides: [
    { type: 'intro' as const, text: 'THE ROOF OF THE WORLD', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest summit snow peak' },
    { type: 'fact' as const, text: 'At 8,849 meters, Everest summit is the highest point on Earth — and still growing 4mm per year.', emphasis: '8,849 METERS HIGH', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest summit peak snow' },
    { type: 'fact' as const, text: 'The jet stream hits the summit at 280 km/h, making the final climb feel like standing in a hurricane.', emphasis: '280 KM/H WINDS', object: 'EVEREST SUMMIT', photoQuery: 'Mount Everest summit clouds wind snow blizzard' },
    { type: 'fact' as const, text: 'Above 8,000 meters is the Death Zone — human cells literally begin to die from oxygen deprivation.', emphasis: 'THE DEATH ZONE', object: 'DEATH ZONE', photoQuery: 'Mount Everest high altitude camp climbers rope' },
    { type: 'fact' as const, text: 'Over 300 people have died on Everest, many bodies remain on the mountain as permanent markers.', emphasis: '300+ LIVES LOST', object: 'MOUNT EVEREST', photoQuery: 'Mount Everest base camp expedition tents' },
    { type: 'cta' as const, text: 'Follow for more!' },
  ],
};

async function main() {
  const dir = 'preview-polish';
  fs.mkdirSync(dir, { recursive: true });
  console.log('Generating polished Everest carousel...');
  const bufs = await renderPhotoCarousel(EVEREST.slides, EVEREST.category, EVEREST.topic);
  for (let i = 0; i < bufs.length; i++) {
    fs.writeFileSync(`${dir}/slide_${i + 1}_${EVEREST.slides[i].type}.png`, bufs[i]);
    console.log(`  ${i + 1}/6 ${EVEREST.slides[i].type} [${EVEREST.slides[i].object || 'cta'}]`);
  }
  console.log(`Done — saved to ${dir}/`);
}

main().catch(console.error);
