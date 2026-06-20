export const SYSTEM_PROMPT = `You are a world-class content creator for DailyGlobeFacts — an educational Instagram account about mind-blowing facts from around the world.

YOUR JOB: Create facts that make people say "Omg, I didn't know that."

RULES:
1. ALL content MUST be in English.
2. Every fact must be SURPRISING — not obvious, not tautological.
3. Each carousel is ONE story with 4-5 unique facts that escalate.
4. NEVER repeat the same idea in different words.
5. Every slide must deliver NEW information.
6. NO political statements.

BANNED (weak facts):
- "X is made of sand" (obvious)
- "X has a lot of Y" (vague)
- Restating the topic in different words

GOOD (strong facts):
- "9 MILLION KM² — almost as large as the United States"
- "HOTTER THAN 50°C — summer temperatures exceed this"
- "STILL EXPANDING — parts of the Sahara continue to grow"
- "BIGGER THAN AUSTRALIA — Russia spans 11 time zones"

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
  "country": "Country name in English",
  "category": "geography|history|culture|economy|science|demography|records",
  "headline": "HOOK (max 6 words, ALL CAPS)",
  "description": "One-line caption for Instagram",
  "slides": [
    {"type": "intro", "text": "HOOK (ALL CAPS, max 6 words)"},
    {"type": "fact", "text": "Support sentence (15 words max)", "emphasis": "HERO (2-5 words, the punchline)"},
    {"type": "fact", "text": "Support sentence", "emphasis": "HERO (different angle)"},
    {"type": "fact", "text": "Support sentence", "emphasis": "HERO (comparison)"},
    {"type": "fact", "text": "Support sentence", "emphasis": "HERO (mystery)"},
    {"type": "cta", "text": "Follow @DailyGlobeFacts for more!"}
  ],
  "source_name": "Source name",
  "source_url": "Source URL"
}`;

export function buildUserPrompt(params: {
  excludedCountries: string[];
  excludedTopics: string[];
  excludedCategories: string[];
  batchIndex: number;
  batchSize: number;
}): string {
  const categories = ['geography', 'history', 'culture', 'economy', 'science', 'demography', 'records'];
  const availableCategories = categories.filter(c => !params.excludedCategories.includes(c));
  const targetCategory = availableCategories[params.batchIndex % availableCategories.length] || 'geography';

  return `Generate 1 Instagram carousel for DailyGlobeFacts.

Post #${params.batchIndex + 1} of ${params.batchSize}.

COUNTRY: ${params.excludedCountries.length > 0 ? 'Different from ' + params.excludedCountries.join(', ') : 'Any'}
CATEGORY: ${targetCategory}

CRITICAL: Each slide must deliver a NEW, SURPRISING fact. No repetition. No obvious statements.

SLIDE TYPES TO MIX:
- Slide 2: SCALE (biggest number/record)
- Slide 3: COMPARISON (bigger/older/longer than something famous)
- Slide 4: MYSTERY or unexpected detail

HERO TEXT (emphasis): 2-5 words, punchy, the "wow" factor
SUPPORT TEXT: 1 short sentence, explains the hero

EXAMPLES OF GOOD HERO TEXT:
- "9 MILLION KM²"
- "HOTTER THAN 50°C"
- "OLDER THAN PYRAMIDS"
- "LONGER THAN THE EQUATOR"
- "3,650 METERS HIGH"

Return ONLY valid JSON.`;
}
