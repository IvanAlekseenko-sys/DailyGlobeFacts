import 'dotenv/config';
import { renderSlide } from './src/modules/carousel/renderer.js';
import { createClient } from '@supabase/supabase-js';
import * as fs from 'fs';
import * as path from 'path';

const sb = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

async function main() {
  // Get 5 posts from different countries
  const { data: posts, error } = await sb
    .from('posts')
    .select('*')
    .eq('is_deleted', false)
    .not('country', 'eq', 'Iceland')
    .order('created_at', { ascending: false })
    .limit(5);

  if (error || !posts || posts.length === 0) {
    console.error('No posts found');
    process.exit(1);
  }

  const outputDir = path.join(process.cwd(), 'preview-v2');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
  }

  for (const post of posts) {
    console.log(`\n=== ${post.country} | ${post.category} ===`);
    console.log(`Title: ${post.headline}`);

    const postDir = path.join(outputDir, post.country.toLowerCase().replace(/\s+/g, '-'));
    if (!fs.existsSync(postDir)) {
      fs.mkdirSync(postDir);
    }

    for (let i = 0; i < post.slides.length; i++) {
      const slide = post.slides[i];
      const buffer = await renderSlide(slide, post.category, i + 1, post.slides.length);
      const fileName = `slide_${i + 1}_${slide.type}.png`;
      const filePath = path.join(postDir, fileName);
      fs.writeFileSync(filePath, buffer);
      console.log(`  Saved: ${fileName} (${buffer.length} bytes)`);
    }

    console.log(`Caption: ${post.description}`);
    console.log(`Hashtags: ${post.hashtags?.join(' ')}`);
    console.log(`Source: ${post.source_name}`);
  }

  console.log(`\nAll carousels saved to ${outputDir}/`);
}

main().catch(console.error);
