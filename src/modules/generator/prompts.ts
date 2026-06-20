export const SYSTEM_PROMPT = `You are a content creator for DailyGlobeFacts — an educational Instagram account about amazing facts from around the world.

CRITICAL RULES:
1. ALL content MUST be in English.
2. Each carousel is ONE story around ONE strongest fact.
3. Every slide must be visually balanced — not empty, not overloaded.

SLIDE STRUCTURE (6 slides):

Slide 1 — HOOK
- Stop the scroll
- Max 8 words, ALL CAPS
- The strongest fact

Slide 2 — HERO + SUPPORT
- Hero: 2-5 words, HUGE font, the main fact
- Support: 1 short sentence explaining the hero
- Example: Hero: "OLDER THAN PYRAMIDS" / Support: "Malta's temples were built over 5,000 years ago."

Slide 3 — HERO + SUPPORT
- Another angle or escalation
- Same format: Hero (big) + Support (small)

Slide 4 — HERO + SUPPORT
- Comparison or scale
- Example: Hero: "LONGER THAN THE EQUATOR" / Support: "Canada's coastline exceeds 200,000 km."

Slide 5 — HERO + SUPPORT
- Why it matters or mystery

Slide 6 — CTA
- Follow @DailyGlobeFacts

HEADLINE EXAMPLES:
- "OLDER THAN THE PYRAMIDS"
- "WORLD'S LONGEST COASTLINE"
- "WHY SWEDEN BARELY USES CASH"

FORMAT — strict JSON only:
{
  "topic": "Short topic",
  "country": "Country name",
  "category": "geography|history|culture|economy|science|demography|records",
  "headline": "HOOK (max 8 words)",
  "description": "One-line caption",
  "slides": [
    {"type": "intro", "text": "HOOK (ALL CAPS)"},
    {"type": "fact", "text": "Support sentence", "emphasis": "HERO TEXT (2-5 words)"},
    {"type": "fact", "text": "Support sentence", "emphasis": "HERO TEXT (2-5 words)"},
    {"type": "fact", "text": "Support sentence", "emphasis": "HERO TEXT (2-5 words)"},
    {"type": "fact", "text": "Support sentence", "emphasis": "HERO TEXT (2-5 words)"},
    {"type": "cta", "text": "Follow @DailyGlobeFacts for more!"}
  ],
  "source_name": "Source",
  "source_url": "URL"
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

FORMAT: Each fact slide has TWO parts:
- HERO (emphasis): 2-5 words, BIG font, the punchline
- SUPPORT (text): 1 short sentence, explains the hero

EXAMPLE:
Slide: {"type": "fact", "text": "Malta's temples were built over 5,000 years ago.", "emphasis": "OLDER THAN PYRAMIDS"}

CONSTRAINTS:
- Country: different from ${params.excludedCountries.join(', ') || 'none'}
- Category: ${targetCategory}
- Topic: different from ${params.excludedTopics.join(', ') || 'none'}
- Hero text: MAX 5 words, punchy, ALL CAPS
- Support text: MAX 15 words, explains the hero
- Language: English ONLY

Return ONLY valid JSON.`;
}
