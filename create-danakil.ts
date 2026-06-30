import 'dotenv/config';
import { renderSlide } from './src/modules/carousel/renderer.js';
import { createClient } from '@supabase/supabase-js';
import { v4 as uuid } from 'uuid';
import * as fs from 'fs';
import * as path from 'path';

const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

// Danakil Depression carousel - curated content
const CAROUSEL = {
  topic: 'Danakil Depression',
  country: 'Ethiopia',
  category: 'geography' as const,
  headline: "EARTH'S HOTTEST EDGE",
  description: 'The Danakil Depression in Ethiopia is one of the most extreme places on the planet.',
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
      text: 'Located 125 meters below sea level, it sits in the Afar Triangle where three tectonic plates meet.',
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
      text: 'The Afar people have lived here for centuries, mining salt from the scorching desert floor.',
      emphasis: 'SALT MINING FOR CENTURIES',
      object: 'AFAR PEOPLE',
    },
    {
      type: 'cta' as const,
      text: 'Follow @DailyGlobeFacts for more!',
    },
  ],
  source_name: 'National Geographic',
  source_url: 'https://www.nationalgeographic.com',
};

async function main() {
  const batchId = uuid();
  const outputDir = path.join(process.cwd(), 'preview-danakil');

  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });

  console.log('=== DANAKIL DEPRESSION CAROUSEL ===\n');

  // Save to Supabase
  const { data: post } = await sb.from('posts').insert({
    ...CAROUSEL,
    body: CAROUSEL.description,
    openai_model: 'curated',
    prompt_version: 'manual',
    batch_id: batchId,
    batch_index: 0,
    token_count: 0,
    generation_cost_usd: 0,
    status: 'draft',
  }).select().single();

  console.log('Post saved to Supabase:', post?.id);

  // Render slides
  for (let i = 0; i < CAROUSEL.slides.length; i++) {
    const slide = CAROUSEL.slides[i];
    const buffer = await renderSlide(slide, CAROUSEL.category, i + 1, CAROUSEL.slides.length);
    const fileName = `slide_${i + 1}_${slide.type}.png`;
    fs.writeFileSync(path.join(outputDir, fileName), buffer);
    console.log(`\nSlide ${i + 1} (${slide.type}):`);
    if ('object' in slide && slide.object) console.log(`  Object: ${slide.object}`);
    if ('text' in slide) console.log(`  Text: ${slide.text}`);
    if ('emphasis' in slide && slide.emphasis) console.log(`  Hero: ${slide.emphasis}`);
  }

  console.log('\n=== CONTENT SUMMARY ===');
  console.log(`Location: ${CAROUSEL.topic}`);
  console.log(`Country: ${CAROUSEL.country}`);
  console.log(`Headline: ${CAROUSEL.headline}`);
  console.log(`Caption: ${CAROUSEL.description}`);
  console.log(`Source: ${CAROUSEL.source_name}`);
  console.log(`\nSlides saved to ${outputDir}/`);
}

main().catch(console.error);
