import 'dotenv/config';
import { renderSlide } from './src/modules/carousel/renderer.js';
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);

async function main() {
  const postId = 'a164ea4d-ff2a-44f0-acbc-fa5abeb72852';
  const { data: post, error } = await sb.from('posts').select('*').eq('id', postId).single();

  if (error || !post) {
    console.error('Post not found');
    process.exit(1);
  }

  console.log('Rendering:', post.headline);

  const outputDir = path.join(process.cwd(), 'preview-font-test');
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir);

  for (let i = 0; i < post.slides.length; i++) {
    const slide = post.slides[i];
    const buffer = await renderSlide(slide, post.category, i + 1, post.slides.length);
    fs.writeFileSync(path.join(outputDir, `slide_${i + 1}.png`), buffer);
    console.log(`  slide_${i + 1}.png: "${slide.text.substring(0, 50)}..."`);
  }

  console.log('Done!');
}

main().catch(console.error);
