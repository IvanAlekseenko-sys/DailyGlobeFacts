import OpenAI from 'openai';
import { config } from '../../config/index.js';
import { supabase } from '../../db/supabase.js';
import { Post, PostCaption, SlideContent } from './content.types.js';
import { getModel, calculateCost } from '../../db/settings.js';
import { logger } from '../../utils/logger.js';

const openai = new OpenAI({ apiKey: config.openai.apiKey });

const CAPTION_PROMPT = `You are an Instagram caption writer for DailyGlobeFacts — an educational geography account.

Write a caption for this carousel post. The caption must:

1. Start with the location emoji and format:
📍 Location, Country

2. Write 2-4 engaging sentences expanding on the carousel story.
- Include one surprising or memorable fact
- Use an inviting, conversational tone
- NOT academic or Wikipedia-style

3. End with a soft engagement question that invites comments.

4. Generate 5-15 relevant hashtags. Prioritize:
- travel, geography, nature, hidden places, earth facts
- Location-specific hashtags
- General discovery/wonder hashtags

FORMAT — strict JSON:
{
  "caption": "📍 Location, Country\\n\\n2-4 sentences...\\n\\nQuestion?",
  "hashtags": ["travel", "geography", ...],
  "hook_score": 7
}

hook_score: 1-10 rating of how catchy/engaging the caption is.

Write ONLY valid JSON.`;

interface CaptionResult {
  caption: string;
  hashtags: string[];
  hook_score: number;
}

export class CaptionService {
  async generate(post: Post): Promise<PostCaption> {
    // Determine next version
    const version = (post.caption_version || 0) + 1;

    const userPrompt = this.buildPrompt(post);

    const completion = await openai.chat.completions.create({
      model: getModel(),
      max_completion_tokens: 800,
      messages: [
        { role: 'system', content: CAPTION_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error('Empty caption response');

    const parsed = JSON.parse(content) as CaptionResult;

    const model = getModel();
    const promptTokens = completion.usage?.prompt_tokens || 0;
    const completionTokens = completion.usage?.completion_tokens || 0;
    const costUsd = calculateCost(model, promptTokens, completionTokens);

    // Deactivate previous captions
    await supabase
      .from('post_captions')
      .update({ is_active: false })
      .eq('post_id', post.id)
      .eq('is_active', true);

    // Insert new caption
    const { data: captionRow, error } = await supabase
      .from('post_captions')
      .insert({
        post_id: post.id,
        version,
        caption: parsed.caption,
        hashtags: parsed.hashtags || [],
        hook_score: parsed.hook_score || null,
        openai_model: model,
        prompt_version: 'caption-v1',
        token_count: completion.usage?.total_tokens || 0,
        generation_cost_usd: costUsd,
        is_active: true,
      })
      .select()
      .single();

    if (error) throw error;

    // Update posts table with current caption
    await supabase
      .from('posts')
      .update({
        caption: parsed.caption,
        caption_version: version,
        hashtags: parsed.hashtags || [],
      })
      .eq('id', post.id);

    logger.info({
      postId: post.id,
      version,
      hookScore: parsed.hook_score,
      hashtagsCount: parsed.hashtags?.length || 0,
      cost: costUsd.toFixed(4),
    }, 'Caption generated');

    return captionRow as PostCaption;
  }

  async getActiveCaption(postId: string): Promise<PostCaption | null> {
    const { data, error } = await supabase
      .from('post_captions')
      .select('*')
      .eq('post_id', postId)
      .eq('is_active', true)
      .single();

    if (error && error.code !== 'PGRST116') throw error;
    return data as PostCaption | null;
  }

  async getCaptionHistory(postId: string): Promise<PostCaption[]> {
    const { data, error } = await supabase
      .from('post_captions')
      .select('*')
      .eq('post_id', postId)
      .order('version', { ascending: true });

    if (error) throw error;
    return (data || []) as PostCaption[];
  }

  async regenerate(postId: string): Promise<PostCaption> {
    const { data: post, error } = await supabase
      .from('posts')
      .select('*')
      .eq('id', postId)
      .single();

    if (error) throw error;
    return this.generate(post as Post);
  }

  private buildPrompt(post: Post): string {
    const slides = post.slides || [];
    const facts = slides
      .filter((s: SlideContent) => s.type === 'fact')
      .map((s: SlideContent) => `- ${s.emphasis}: ${s.text}`)
      .join('\n');

    return `Post topic: ${post.topic}
Country: ${post.country || 'Unknown'}
Category: ${post.category}
Headline: ${post.headline}

Carousel facts:
${facts}

Generate an Instagram caption and hashtags for this post.`;
  }
}

export const captionService = new CaptionService();
