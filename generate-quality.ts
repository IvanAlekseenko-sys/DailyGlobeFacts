import 'dotenv/config';
import { renderSlide, validateCarouselQuality } from './src/modules/carousel/renderer.js';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuid } from 'uuid';

const sb = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

const SYSTEM_PROMPT = `You are a world-class content creator for DailyGlobeFacts — an educational Instagram account about mind-blowing facts from around the world.

YOUR JOB: Create facts that make people say "Omg, I didn't know that."

RULES:
1. ALL content MUST be in English.
2. Every fact must be SURPRISING — not obvious, not tautological.
3. Each carousel is ONE story with 4-5 unique facts that escalate.
4. NEVER repeat the same idea in different words.
5. Every slide must deliver NEW information.

SLIDE TYPES (mix them):
TYPE A: Hero statement (huge text, 2-5 words)
TYPE B: Hero + support (big fact + short explanation)
TYPE C: Statistic (large number as hero)
TYPE D: Comparison (A vs B)

CAROUSEL STRUCTURE:
Slide 1: HOOK — strongest, most surprising fact
Slide 2: SCALE — biggest number, record, or superlative
Slide 3: COMPARISON — "bigger/older/longer than X"
Slide 4: MYSTERY — unexpected detail or "why"
Slide 5: CTA — Follow @DailyGlobeFacts

FORMAT — strict JSON:
{
  "topic": "Short topic",
  "country": "Country name",
  "category": "geography|history|culture|economy|science|demography|records",
  "headline": "HOOK (max 6 words, ALL CAPS)",
  "description": "One-line caption",
  "slides": [
    {"type": "intro", "text": "HOOK (ALL CAPS)"},
    {"type": "fact", "text": "Support (15 words max)", "emphasis": "HERO (2-5 words)"},
    {"type": "fact", "text": "Support", "emphasis": "HERO (different angle)"},
    {"type": "fact", "text": "Support", "emphasis": "HERO (comparison)"},
    {"type": "fact", "text": "Support", "emphasis": "HERO (mystery)"},
    {"type": "cta", "text": "Follow @DailyGlobeFacts for more!"}
  ],
  "source_name": "Source",
  "source_url": "URL"
}`;

const TEST_POSTS = [
  { country: 'Egypt', category: 'history', topic: 'ancient Egyptian engineering' },
  { country: 'Iceland', category: 'geography', topic: 'Iceland unique geography' },
  { country: 'Japan', category: 'culture', topic: 'Japanese technology and innovation' },
];

async function main() {
  const batchId = uuid();
  const outputDir = path.join(process.cwd(), 'preview-quality');

  for (let i = 0; i < TEST_POSTS.length; i++) {
    const { country, category, topic } = TEST_POSTS[i];

    console.log(`\n=== ${country} | ${category} ===`);

    const userPrompt = `Generate 1 Instagram carousel for DailyGlobeFacts.
COUNTRY: ${country}
CATEGORY: ${category}
TOPIC: ${topic}

CRITICAL: Each slide must deliver a NEW, SURPRISING fact. No repetition.
HERO TEXT: 2-5 words, punchy, the "wow" factor.
SUPPORT TEXT: 1 short sentence, explains the hero.

Return ONLY valid JSON.`;

    const completion = await openai.chat.completions.create({
      model: 'gpt-5.4-mini',
      max_completion_tokens: 2000,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) continue;

    const parsed = JSON.parse(content);
    console.log('Headline:', parsed.headline);

    // Validate quality
    const quality = validateCarouselQuality(parsed.slides);
    console.log(`Quality score: ${quality.score}/100`);
    if (quality.issues.length > 0) {
      console.log('Issues:', quality.issues.join(', '));
    }

    // Save to Supabase
    const { data: post } = await sb.from('posts').insert({
      topic: parsed.topic,
      country: parsed.country,
      category: parsed.category,
      headline: parsed.headline,
      description: parsed.description,
      body: parsed.description || '',
      slides: parsed.slides,
      source_name: parsed.source_name,
      source_url: parsed.source_url,
      openai_model: 'gpt-5.4-mini',
      prompt_version: 'v3-quality',
      batch_id: batchId,
      batch_index: i,
      token_count: completion.usage?.total_tokens || 0,
      generation_cost_usd: 0,
      status: 'draft',
    }).select().single();

    // Render slides
    const postDir = path.join(outputDir, country.toLowerCase());
    if (!fs.existsSync(postDir)) fs.mkdirSync(postDir, { recursive: true });

    for (let j = 0; j < parsed.slides.length; j++) {
      const slide = parsed.slides[j];
      const buffer = await renderSlide(slide, category, j + 1, parsed.slides.length);
      fs.writeFileSync(path.join(postDir, `slide_${j + 1}.png`), buffer);
    }

    console.log(`Saved ${parsed.slides.length} slides`);
  }

  console.log('\n=== All carousels generated ===');
}

main().catch(console.error);
