import 'dotenv/config';
import { renderSlide } from './src/modules/carousel/renderer.js';
import { createClient } from '@supabase/supabase-js';
import OpenAI from 'openai';
import * as fs from 'fs';
import * as path from 'path';
import { v4 as uuid } from 'uuid';

const sb = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SECRET_KEY!
);

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

const SYSTEM_PROMPT = `You are a content creator for DailyGlobeFacts — an educational Instagram account about amazing facts from around the world.

CRITICAL RULES:
1. ALL content MUST be in English.
2. Each carousel is ONE story built around ONE strongest fact.
3. NOT a list of random facts. It's a mini-narrative.
4. Every slide must make the reader want to see the next slide.

STORY STRUCTURE (6 slides):

Slide 1 — HOOK: Max 8 words. The strongest fact. Stop the scroll.
Slide 2 — MAIN FACT: Explain the core fact. One sentence.
Slide 3 — ESCALATION: Make it even more interesting. Unexpected detail.
Slide 4 — SCALE / COMPARISON: Show scale through comparison.
Slide 5 — MYSTERY / WHY IT MATTERS: Why important? What's unknown?
Slide 6 — CTA: Follow @DailyGlobeFacts

HEADLINE EXAMPLES:
- "These Temples Are Older Than The Pyramids"
- "The Country With More Lakes Than The Rest Of The World"
- "Why Sweden Rarely Uses Cash"

FORMAT — strict JSON only:
{
  "topic": "Short topic",
  "country": "Country name",
  "category": "geography|history|culture|economy|science|demography|records",
  "headline": "HOOK (max 8 words)",
  "description": "One-line caption",
  "slides": [
    {"type": "intro", "text": "HOOK (ALL CAPS)"},
    {"type": "fact", "text": "Main fact", "emphasis": "Key number"},
    {"type": "fact", "text": "Escalation", "emphasis": "Key word"},
    {"type": "fact", "text": "Comparison", "emphasis": "Key comparison"},
    {"type": "fact", "text": "Why it matters", "emphasis": "Key insight"},
    {"type": "cta", "text": "Follow @DailyGlobeFacts for more!"}
  ],
  "source_name": "Source",
  "source_url": "URL"
}`;

const COUNTRIES_CATEGORIES = [
  { country: 'Canada', category: 'geography' },
  { country: 'Malta', category: 'history' },
  { country: 'Argentina', category: 'science' },
  { country: 'Thailand', category: 'culture' },
  { country: 'Sweden', category: 'economy' },
];

async function main() {
  const batchId = uuid();
  const outputDir = path.join(process.cwd(), 'preview-v3');

  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
  }

  for (let i = 0; i < COUNTRIES_CATEGORIES.length; i++) {
    const { country, category } = COUNTRIES_CATEGORIES[i];

    console.log(`\n=== Generating: ${country} | ${category} ===`);

    const userPrompt = `Generate 1 Instagram carousel for DailyGlobeFacts.

Country: ${country}
Category: ${category}

THE STORY APPROACH:
- Find THE ONE most surprising fact about ${country}
- Build the ENTIRE carousel around that single fact
- Each slide reinforces the main fact
- NOT a list of 5 random facts

SLIDE RULES:
- Slide 1 (hook): Max 8 words. ALL CAPS. The strongest fact.
- Slide 2 (main): Explain the core fact. One sentence.
- Slide 3 (escalation): Make it more surprising. Unexpected detail.
- Slide 4 (comparison): Show scale. "Older than..." / "More than..."
- Slide 5 (mystery): Why it matters. What's unknown.
- Slide 6 (cta): Follow @DailyGlobeFacts

Return ONLY valid JSON, no markdown.`;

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
    if (!content) {
      console.error('Empty response');
      continue;
    }

    const parsed = JSON.parse(content);
    console.log('\nGenerated content:');
    console.log(JSON.stringify(parsed, null, 2));

    // Save to Supabase
    const { data: post, error } = await sb.from('posts').insert({
      topic: parsed.topic,
      country: parsed.country,
      category: parsed.category,
      headline: parsed.headline,
      description: parsed.description,
      body: parsed.description,
      hashtags: parsed.hashtags || [],
      slides: parsed.slides,
      source_name: parsed.source_name,
      source_url: parsed.source_url,
      openai_model: 'gpt-5.4-mini',
      prompt_version: 'v2-story',
      batch_id: batchId,
      batch_index: i,
      token_count: completion.usage?.total_tokens || 0,
      generation_cost_usd: 0,
      status: 'draft',
    }).select().single();

    if (error) {
      console.error('DB error:', error);
      continue;
    }

    // Render slides
    const postDir = path.join(outputDir, country.toLowerCase());
    if (!fs.existsSync(postDir)) {
      fs.mkdirSync(postDir);
    }

    for (let j = 0; j < parsed.slides.length; j++) {
      const slide = parsed.slides[j];
      const buffer = await renderSlide(slide, category, j + 1, parsed.slides.length);
      const fileName = `slide_${j + 1}_${slide.type}.png`;
      fs.writeFileSync(path.join(postDir, fileName), buffer);
    }

    console.log(`\nSlides saved to ${postDir}/`);
  }

  console.log('\n=== All carousels generated ===');
}

main().catch(console.error);
