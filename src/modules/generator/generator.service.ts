import OpenAI from 'openai';
import { config } from '../../config/index.js';
import { contentService } from '../content/content.service.js';
import { captionService } from '../content/caption.service.js';
import { Post, SlideContent } from '../content/content.types.js';
import { SYSTEM_PROMPT, buildUserPrompt } from './prompts.js';
import { v4 as uuid } from 'uuid';
import { logger } from '../../utils/logger.js';
import {
  getModel,
  getPromptVersion,
  calculateCost,
  checkBudget,
} from '../../db/settings.js';
import { supabase } from '../../db/supabase.js';

const openai = new OpenAI({ apiKey: config.openai.apiKey });

interface GeneratedPost {
  topic: string;
  country: string;
  country_code: string;
  country_flag: string;
  category: string;
  headline: string;
  description: string;
  fun_fact: string;
  hashtags: string[];
  slides: SlideContent[];
  music_mood: string;
  music_genre: string;
  music_keywords: string[];
  music_energy: number;
  music_notes: string;
  content_mood: { primary: string; secondary: string; intensity: number };
  source_name: string;
  source_url: string;
}

export async function generateBatch(count: number): Promise<{ batchId: string; posts: Post[] }> {
  const budget = await checkBudget();
  if (!budget.allowed) {
    logger.warn({ reason: budget.reason }, 'Budget exceeded, skipping generation');
    throw new Error(budget.reason);
  }

  const batchId = uuid();
  const model = getModel();
  const promptVersion = getPromptVersion();
  const excludedCountries = await contentService.getPublishedCountries();
  const excludedTopics = await contentService.getExistingTopics();
  const excludedCategories = await contentService.getExistingCategories();

  logger.info({ batchId, count, model, promptVersion, excludedCountries: excludedCountries.length, excludedTopics: excludedTopics.length }, 'Starting batch generation');

  const startTime = new Date().toISOString();

  // Track countries and categories within this batch
  const batchCountries: string[] = [];
  const batchCategories: string[] = [];
  const batchTopics: string[] = [];

  const results = await Promise.allSettled(
    Array.from({ length: count }, (_, i) =>
      generateSingle(
        batchId,
        i,
        count,
        excludedCountries,
        excludedTopics,
        excludedCategories,
        batchCountries,
        batchCategories,
        batchTopics,
        model,
        promptVersion
      )
    )
  );

  const posts: Post[] = [];
  let success = 0;
  let failed = 0;
  let totalTokens = 0;
  let totalCost = 0;

  for (const result of results) {
    if (result.status === 'fulfilled' && result.value) {
      posts.push(result.value);
      success++;
      totalTokens += result.value.token_count || 0;
      totalCost += result.value.generation_cost_usd || 0;

      // Track for next posts in batch
      if (result.value.country) batchCountries.push(result.value.country);
      if (result.value.category) batchCategories.push(result.value.category);
      if (result.value.topic) batchTopics.push(result.value.topic);
    } else {
      failed++;
      if (result.status === 'rejected') {
        logger.error({ error: result.reason }, 'Generation failed');
      }
    }
  }

  // Log the batch generation
  await supabase.from('generation_logs').insert({
    batch_id: batchId,
    started_at: startTime,
    finished_at: new Date().toISOString(),
    model,
    prompt_version: promptVersion,
    posts_generated: count,
    success_count: success,
    failed_count: failed,
    total_tokens: totalTokens,
    total_cost_usd: totalCost,
  });

  logger.info({ batchId, success, failed, totalTokens, totalCost: totalCost.toFixed(4) }, 'Batch generation complete');

  return { batchId, posts };
}

async function generateSingle(
  batchId: string,
  index: number,
  batchSize: number,
  globalExcludedCountries: string[],
  globalExcludedTopics: string[],
  globalExcludedCategories: string[],
  batchCountries: string[],
  batchCategories: string[],
  batchTopics: string[],
  model: string,
  promptVersion: string
): Promise<Post | null> {
  const allExcludedCountries = [...globalExcludedCountries, ...batchCountries];
  const allExcludedTopics = [...globalExcludedTopics, ...batchTopics];
  const allExcludedCategories = [...globalExcludedCategories, ...batchCategories];

  const userPrompt = buildUserPrompt({
    excludedCountries: allExcludedCountries,
    excludedTopics: allExcludedTopics,
    excludedCategories: allExcludedCategories,
    batchIndex: index,
    batchSize,
  });

  try {
    const completion = await openai.chat.completions.create({
      model,
      max_completion_tokens: config.openai.maxTokens,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error('Empty response from OpenAI');

    const parsed = JSON.parse(content) as GeneratedPost & {
      headline_candidates?: string[];
      headline_scores?: Record<string, number>;
      story_score?: number;
      story_summary?: string;
      selected_story?: string;
      alternative_scores?: Record<string, number>;
    };

    // Log story selection for debugging
    if (parsed.alternative_scores) {
      logger.info({
        batchId,
        index,
        headline: parsed.headline,
        selectedStory: parsed.selected_story,
        storyScore: parsed.story_score,
        alternatives: parsed.alternative_scores,
        storySummary: parsed.story_summary,
      }, 'Story selection');
    } else if (parsed.headline_candidates) {
      logger.info({
        batchId,
        index,
        headline: parsed.headline,
        candidates: parsed.headline_candidates,
        scores: parsed.headline_scores,
        storyScore: parsed.story_score,
        storySummary: parsed.story_summary,
      }, 'Headline selection');
    }

    // Validate country uniqueness within batch
    if (batchCountries.includes(parsed.country)) {
      logger.warn({ country: parsed.country, batchId, index }, 'Duplicate country in batch, skipping');
      return null;
    }

    // Validate topic uniqueness (existing DB topics + batch topics)
    if (allExcludedTopics.some(t => t.toLowerCase() === parsed.topic?.toLowerCase())) {
      logger.warn({ topic: parsed.topic, batchId, index }, 'Duplicate topic, skipping');
      return null;
    }

    const slides: SlideContent[] = parsed.slides || [
      { type: 'intro', text: parsed.headline },
      { type: 'cta', text: 'Discover more hidden places' },
    ];

    const tokenCount = completion.usage?.total_tokens || 0;
    const promptTokens = completion.usage?.prompt_tokens || 0;
    const completionTokens = completion.usage?.completion_tokens || 0;
    const costUsd = calculateCost(model, promptTokens, completionTokens);

    const post = await contentService.create({
      topic: parsed.topic,
      country: parsed.country || undefined,
      country_code: parsed.country_code || undefined,
      country_flag: parsed.country_flag || undefined,
      category: (parsed.category as any) || 'other',
      headline: parsed.headline,
      description: parsed.description,
      body: parsed.description || '',
      fun_fact: parsed.fun_fact || '',
      slides,
      music_mood: parsed.music_mood || undefined,
      music_genre: parsed.music_genre || undefined,
      music_keywords: parsed.music_keywords || undefined,
      music_energy: parsed.music_energy || undefined,
      music_notes: parsed.music_notes || undefined,
      content_mood: parsed.content_mood || undefined,
      source_name: parsed.source_name,
      source_url: parsed.source_url,
      openai_model: model,
      prompt_version: promptVersion,
      batch_id: batchId,
      batch_index: index,
      token_count: tokenCount,
      generation_cost_usd: costUsd,
    });

    // Generate caption (independent from slides)
    try {
      await captionService.generate(post);
    } catch (captionError) {
      logger.error({ postId: post.id, error: captionError }, 'Caption generation failed (post saved without caption)');
    }

    // Re-fetch post with updated caption
    return await contentService.getById(post.id) || post;
  } catch (error) {
    logger.error({ error, batchId, index }, 'Failed to generate post');
    return null;
  }
}

export async function regenerateHooks(post: Post): Promise<Post | null> {
  const model = getModel();
  const promptVersion = getPromptVersion();

  const hookPrompt = `Regenerate headlines for an existing Instagram carousel about "${post.topic}" in ${post.country || 'unknown country'}.

Category: ${post.category}
Current headline: ${post.headline}

Existing facts (keep the same topics, just improve the headlines):
${post.slides.filter(s => s.type === 'fact').map((s, i) => `${i + 1}. Hero: "${s.emphasis}" — Fact: "${s.text}"`).join('\n')}

RULES:
1. Generate 5-10 hook candidates for the intro slide, score with weighted formula (Scroll-Stopping×2 + Curiosity×2 + Emotion×1 + Swipe×1), pick best
2. Generate 3 headline candidates for each fact slide, pick best
3. Keep the same fact text and location — only improve headlines
4. Location format: "${post.topic} • ${post.country || ''}"

Return ONLY valid JSON matching this format:
{
  "headline": "BEST HOOK",
  "headline_candidates": ["c1", "c2", "c3", "c4", "c5"],
  "headline_scores": {"scroll_stopping": N, "curiosity": N, "emotion": N, "swipe": N, "weighted_total": N},
  "slides": [
    {"type": "intro", "text": "HOOK", "object": "${post.topic} • ${post.country || ''}"},
    {"type": "fact", "text": "existing fact text", "emphasis": "IMPROVED HERO", "object": ""},
    ...
    {"type": "cta", "text": "Discover more hidden places"}
  ]
}`;

  try {
    const completion = await openai.chat.completions.create({
      model,
      max_completion_tokens: 1500,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: hookPrompt },
      ],
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error('Empty response');

    const parsed = JSON.parse(content) as any;

    if (parsed.headline_candidates) {
      logger.info({
        postId: post.id,
        headline: parsed.headline,
        candidates: parsed.headline_candidates,
        scores: parsed.headline_scores,
      }, 'Hooks regenerated');
    }

    // Update post
    const slides = parsed.slides || post.slides;
    const newHeadline = parsed.headline || post.headline;

    const tokenCount = completion.usage?.total_tokens || 0;
    const costUsd = calculateCost(model, completion.usage?.prompt_tokens || 0, completion.usage?.completion_tokens || 0);

    await contentService.update(post.id, {
      headline: newHeadline,
      slides,
    });

    // Regenerate caption with new hooks
    const updatedPost = await contentService.getById(post.id);
    if (updatedPost) {
      try {
        await captionService.generate(updatedPost);
      } catch (e) {
        logger.error({ postId: post.id, error: e }, 'Caption regeneration after hooks failed');
      }
    }

    return await contentService.getById(post.id);
  } catch (error) {
    logger.error({ error, postId: post.id }, 'Failed to regenerate hooks');
    return null;
  }
}
