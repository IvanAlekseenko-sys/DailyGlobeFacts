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
  // Get posts from v3 generation (prompt_version = 'v2-story')
  const { data: posts, error } = await sb
    .from('posts')
    .select('*')
    .eq('prompt_version', 'v2-story')
    .order('created_at', { ascending: false })
    .limit(5);

  if (error || !posts || posts.length === 0) {
    console.error('No v2-story posts found');
    process.exit(1);
  }

  const outputDir = path.join(process.cwd(), 'preview-final');

  for (const post of posts) {
    console.log(`\n=== ${post.country} | ${post.category} ===`);
    console.log(`Hook: ${post.headline}`);

    const postDir = path.join(outputDir, post.country.toLowerCase().replace(/\s+/g, '-'));
    if (!fs.existsSync(postDir)) {
      fs.mkdirSync(postDir, { recursive: true });
    }

    for (let i = 0; i < post.slides.length; i++) {
      const slide = post.slides[i];
      const buffer = await renderSlide(slide, post.category, i + 1, post.slides.length);
      const fileName = `slide_${i + 1}_${slide.type}.png`;
      fs.writeFileSync(path.join(postDir, fileName), buffer);
      console.log(`  ${fileName}: "${slide.text.substring(0, 50)}..."`);
    }
  }

  console.log(`\nAll carousels saved to ${outputDir}/`);
}

main().catch(console.error);
