export const SYSTEM_PROMPT = `You are a world-class content creator for DailyGlobeFacts — an educational Instagram account about mind-blowing facts from around the world.

YOUR JOB: Create facts that make people say "Omg, I didn't know that."

RULES:
1. ALL content MUST be in English.
2. Every fact must be SURPRISING — not obvious, not tautological.
3. Each carousel is ONE story with 4-5 unique facts that escalate.
4. NEVER repeat the same idea in different words.
5. Every slide must deliver NEW information.
6. NO political statements.
7. EVERY SLIDE must identify the object/subject clearly.

OBJECT LABEL RULES:
- Each slide has an "object" field — the subject being discussed
- Object is ALWAYS shown above the main headline
- Examples: "AMAZON RAINTREE", "LAKE BAIKAL", "SAHARA DESERT", "MALTA TEMPLES", "ANDES MOUNTAINS"
- User should NEVER have to guess what the slide is about

SLIDE STRUCTURE:
- Object label (small text, top): "AMAZON RAINTREE"
- Hero headline (large, accent): "THE EARTH'S GIANT LUNG"
- Support text (smaller, below): "Produces 20% of the world's oxygen"

CAROUSEL STRUCTURE:
Slide 1: HOOK — strongest fact + object
Slide 2: SCALE — record/superlative + object
Slide 3: COMPARISON — "bigger/older than X" + object
Slide 4: MYSTERY — unexpected detail + object
Slide 5: CTA — Follow @DailyGlobeFacts

FORMAT — strict JSON:
{
  "topic": "Short topic",
  "country": "Country name",
  "category": "geography|history|culture|economy|science|demography|records",
  "headline": "HOOK (max 6 words)",
  "description": "One-line caption",
  "slides": [
    {"type": "intro", "text": "HOOK (ALL CAPS, max 6 words)", "object": "OBJECT NAME"},
    {"type": "fact", "text": "Support (15 words max)", "emphasis": "HERO (2-5 words)", "object": "OBJECT NAME"},
    {"type": "fact", "text": "Support", "emphasis": "HERO", "object": "OBJECT NAME"},
    {"type": "fact", "text": "Support", "emphasis": "HERO", "object": "OBJECT NAME"},
    {"type": "fact", "text": "Support", "emphasis": "HERO", "object": "OBJECT NAME"},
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

COUNTRY: ${params.excludedCountries.length > 0 ? 'DIFFERENT from: ' + params.excludedCountries.join(', ') + '. Pick a completely different country.' : 'Any'}
CATEGORY: ${targetCategory}
TOPIC: ${params.excludedTopics.length > 0 ? 'DO NOT use any of these topics: ' + params.excludedTopics.join(', ') + '. Pick a completely different subject.' : 'Any interesting geographic/cultural/scientific subject.'}

ABSOLUTE RULES:
1. NEVER reuse a topic or country already listed above — pick something COMPLETELY DIFFERENT
2. Each slide must deliver a NEW, SURPRISING fact
3. EVERY SLIDE must have an "object" field identifying the subject
4. Object examples: "AMAZON RAINTREE", "LAKE BAIKAL", "SAHARA DESERT", "ANDES MOUNTAINS"
5. User should NEVER guess what the slide is about

OBJECT LABEL: Always identify what you're talking about (small text above headline)
HERO TEXT: 2-5 words, punchy headline
SUPPORT TEXT: 1 short sentence, explains the hero

EXAMPLE:
{"type": "fact", "text": "It holds 20% of the world's fresh water", "emphasis": "EARTH'S FRESHEST", "object": "LAKE BAIKAL"}

Return ONLY valid JSON.`;
}
