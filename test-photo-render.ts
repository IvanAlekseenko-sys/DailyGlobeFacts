import 'dotenv/config';
import { renderPhotoCarousel } from './src/modules/carousel/photo-renderer.js';
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

const CAROUSEL = {
  topic: 'Danakil Depression',
  country: 'Ethiopia',
  category: 'geography' as const,
  headline: "EARTH'S HOTTEST EDGE",
  description: 'The Danakil Depression in Ethiopia is one of the most extreme places on the planet — a volcanic desert where temperatures exceed 50°C and acid pools bubble at 108°C.',
  slides: [
    {
      type: 'intro' as const,
      text: "EARTH'S HOTTEST EDGE",
      object: 'DANAKIL DEPRESSION',
    },
    {
      type: 'fact' as const,
      text: 'Summer temperatures regularly exceed 50°C, making it one of the hottest inhabited places on Earth.',
      emphasis: '50°C+ SUMMERS',
      object: 'DANAKIL DEPRESSION',
    },
    {
      type: 'fact' as const,
      text: 'Located 125 meters below sea level, it sits in the Afar Triangle where three tectonic plates are pulling apart.',
      emphasis: '125M BELOW SEA LEVEL',
      object: 'AFAR TRIANGLE',
    },
    {
      type: 'fact' as const,
      text: 'The Dallol hydrothermal field features neon-colored acid pools reaching temperatures up to 108°C.',
      emphasis: '108°C ACID POOLS',
      object: 'DALLOL HOT SPRINGS',
    },
    {
      type: 'fact' as const,
      text: 'The Afar people have mined salt here for centuries, carrying 25kg slabs across the desert by camel.',
      emphasis: 'SALT SLABS BY CAMEL',
      object: 'AFAR PEOPLE',
    },
    {
      type: 'cta' as const,
      text: 'Follow for more amazing facts!',
    },
  ],
  source_name: 'National Geographic',
  source_url: 'https://www.nationalgeographic.com',
};

async function main() {
  const outputDir = path.join(process.cwd(), 'preview-photo-danakil');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  console.log('=== DANAKIL DEPRESSION PHOTO CAROUSEL ===\n');
  console.log('Fetching photos from Pexels...\n');

  const buffers = await renderPhotoCarousel(CAROUSEL.slides, CAROUSEL.category, CAROUSEL.topic);

  for (let i = 0; i < buffers.length; i++) {
    const slide = CAROUSEL.slides[i];
    const fileName = `slide_${i + 1}_${slide.type}.png`;
    fs.writeFileSync(path.join(outputDir, fileName), buffers[i]);

    console.log(`Slide ${i + 1} (${slide.type}):`);
    if ('object' in slide && slide.object) console.log(`  Object: ${slide.object}`);
    if ('text' in slide) console.log(`  Text: ${slide.text.substring(0, 80)}`);
    if ('emphasis' in slide && slide.emphasis) console.log(`  Hero: ${slide.emphasis}`);
  }

  // Save to Supabase
  const batchId = crypto.randomUUID();
  const { data: post } = await sb.from('posts').insert({
    topic: CAROUSEL.topic,
    country: CAROUSEL.country,
    category: CAROUSEL.category,
    headline: CAROUSEL.headline,
    description: CAROUSEL.description,
    body: CAROUSEL.description,
    slides: CAROUSEL.slides,
    source_name: CAROUSEL.source_name,
    source_url: CAROUSEL.source_url,
    openai_model: 'curated-photo',
    prompt_version: 'photo-v1',
    batch_id: batchId,
    batch_index: 0,
    token_count: 0,
    generation_cost_usd: 0,
    status: 'draft',
  }).select().single();

  console.log(`\nPost saved: ${post?.id}`);
  console.log(`\nPNGs saved to ${outputDir}/`);
}

main().catch(console.error);
