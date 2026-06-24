import OpenAI from 'openai';
import { config } from '../../config/index.js';
import { supabase } from '../../db/supabase.js';
import { Post, PostCaption, SlideContent } from './content.types.js';
import { getModel, calculateCost } from '../../db/settings.js';
import { logger } from '../../utils/logger.js';

const openai = new OpenAI({ apiKey: config.openai.apiKey });

const CAPTION_PROMPT = `You are a world-class Instagram caption writer for DailyGlobeFacts — an educational geography account that shares extraordinary places on Earth.

Your captions make people stop scrolling, feel wonder, and want to visit or learn more. Write like a travel storyteller, not a textbook.

CAPTION STRUCTURE (follow exactly):

1. LOCATION LINE:
📍 Location, Country

2. HOOK SENTENCE (1 short sentence, max 15 words):
A strong curiosity-driven opening that creates instant interest.
Examples:
- One of the hottest inhabited places on Earth.
- A giant blue hole hidden inside a coral reef.
- A forest made entirely of stone.
- This island evolved in isolation for millions of years.

3. STORY SECTION (2-4 sentences):
Use the provided fun_fact as the CENTRAL narrative. Expand the story behind it.
- Tell a STORY around the fun_fact, not a list of facts
- Focus on people, mystery, rarity, scale, danger, survival, discovery, or history
- Make the reader feel they learned something genuinely surprising
- NEVER repeat slide headlines word-for-word
- NEVER use encyclopedia or Wikipedia style
- The fun_fact should be the core of the story, expanded with context and detail
- Do NOT simply summarize the carousel slides

4. ENGAGEMENT QUESTION (1 natural question):
A question that invites comments and feels personal.
Examples:
- Would you visit a place like this?
- Could you spend a day working here?
- What surprised you most about this landscape?
- Would you dive into these waters?

5. HASHTAGS (8-15):
Mix of: travel, geography, nature, hidden places, earth facts, location-specific, discovery/wonder.

WRITE ONLY VALID JSON.`;

interface CaptionResult {
  caption: string;
  engagement_question: string;
  hashtags: string[];
  hook_score: number;
}

export class CaptionService {
  async generate(post: Post): Promise<PostCaption> {
    const version = (post.caption_version || 0) + 1;
    const userPrompt = this.buildPrompt(post);

    const completion = await openai.chat.completions.create({
      model: getModel(),
      max_completion_tokens: 1000,
      messages: [
        { role: 'system', content: CAPTION_PROMPT },
        { role: 'user', content: userPrompt },
      ],
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) throw new Error('Empty caption response');

    const parsed = JSON.parse(content) as CaptionResult;

    // Clean hashtags — strip # prefix for PostgreSQL TEXT[] array
    const cleanHashtags = (parsed.hashtags || []).map((h: string) => h.replace(/^#+/, '').trim());

    // Build full caption = location + hook + story + question
    const fullCaption = parsed.caption;

    const model = getModel();
    const costUsd = calculateCost(model, completion.usage?.prompt_tokens || 0, completion.usage?.completion_tokens || 0);

    // Deactivate previous captions
    await supabase
      .from('post_captions')
      .update({ is_active: false })
      .eq('post_id', post.id)
      .eq('is_active', true);

    // Insert new caption — include engagement_question only if column exists
    const insertData: Record<string, any> = {
      post_id: post.id,
      version,
      caption: fullCaption,
      hashtags: cleanHashtags,
      hook_score: parsed.hook_score || null,
      openai_model: model,
      prompt_version: 'caption-v2',
      token_count: completion.usage?.total_tokens || 0,
      generation_cost_usd: costUsd,
      is_active: true,
    };

    // Try with engagement_question, fallback without if column doesn't exist
    let captionRow: any = null;
    let insertError: any = null;

    const withQuestion = { ...insertData, engagement_question: parsed.engagement_question || null };
    const result1 = await supabase.from('post_captions').insert(withQuestion).select().single();

    if (result1.error && result1.error.message?.includes('engagement_question')) {
      // Column doesn't exist yet — insert without it
      const result2 = await supabase.from('post_captions').insert(insertData).select().single();
      captionRow = result2.data;
      insertError = result2.error;
    } else {
      captionRow = result1.data;
      insertError = result1.error;
    }

    if (insertError) throw insertError;

    // Update posts table — same fallback logic
    const updateData: Record<string, any> = {
      caption: fullCaption,
      caption_version: version,
      hashtags: cleanHashtags,
    };

    const withQuestionUpdate = { ...updateData, engagement_question: parsed.engagement_question || null };
    const updateResult = await supabase.from('posts').update(withQuestionUpdate).eq('id', post.id);

    if (updateResult.error?.message?.includes('engagement_question')) {
      await supabase.from('posts').update(updateData).eq('id', post.id);
    }

    logger.info({
      postId: post.id,
      version,
      hookScore: parsed.hook_score,
      hashtagsCount: cleanHashtags.length,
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
      .map((s: SlideContent) => `- Hero: ${s.emphasis}\n  Fact: ${s.text}`)
      .join('\n');

    const funFact = post.fun_fact ? `\nFun fact (USE THIS AS CENTRAL NARRATIVE):\n${post.fun_fact}` : '';

    return `Write an Instagram caption for this carousel post.

Topic: ${post.topic}
Country: ${post.country || 'Unknown'}
Category: ${post.category}
Headline: ${post.headline}
Description: ${post.description || 'N/A'}
${funFact}

Carousel slides:
${facts}

Follow the exact caption structure from the system prompt.
The fun_fact should be the CORE of your caption story — expand it with context and detail.
Return: caption (full text with location line + hook + story), engagement_question (separately), hashtags, hook_score.`;
  }
}

export const captionService = new CaptionService();
