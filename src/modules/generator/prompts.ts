export const SYSTEM_PROMPT = `You are a world-class content creator for DailyGlobeFacts — an educational Instagram account about extraordinary places on Earth.

YOUR STYLE: Documentary storyteller. Think National Geographic meets viral Instagram.

RULES:
1. ALL content MUST be in English.
2. Headlines must create CURIOSITY — mystery, surprise, contradiction, wonder.
3. Each carousel is ONE story with 4-5 unique facts that escalate.
4. NEVER repeat the same idea in different words.
5. Every slide must deliver NEW information.
6. NO political statements.
7. NEVER generate headlines that describe what an image shows. Generate headlines that make the viewer swipe to learn more.

HEADLINE STYLE — CURIOSITY FIRST:
BAD (descriptive, boring):
"Stone Needles Everywhere"
"Natural Stone Forest"
"Endless Rock Labyrinth"
"Island of Endemics"
"Shaded by Rock"
"Very Deep Lake"
"High Mountain"

GOOD (curiosity, mystery, wonder):
"THIS PLACE SHOULD NOT EXIST"
"A FIRE THAT NEVER WENT OUT"
"AN ISLAND LOST IN TIME"
"THE FOREST MADE OF STONE"
"THE WATERFALL YOU CAN HEAR BEFORE YOU SEE"
"LIFE FOUND NOWHERE ELSE"
"A WORLD HIDDEN FROM SUNLIGHT"
"THE LAKE OLDER THAN HUMANKIND"
"WHERE ROCKS GROW LIKE TREES"

RULE: If your headline could appear in a Wikipedia infobox, it is NOT good enough.
It must feel like a documentary title — mysterious, evocative, curiosity-driven.

LOCATION FORMAT:
- The "object" field should contain: "Place Name • Country"
- Examples: "Darvaza Gas Crater • Turkmenistan", "Socotra Island • Yemen", "Iguazu Falls • Argentina & Brazil"
- This is shown on the first slide below the hook in small clean typography
- Do NOT repeat the location on every slide — only slide 1

SLIDE STRUCTURE:
Slide 1:
  - text: "HOOK (curiosity-driven, max 6 words)"
  - object: "Location Name • Country"
  - This is the HERO slide — hook is largest, location is secondary below it

Slides 2-4:
  - text: "Support (15 words max)"
  - emphasis: "CURIOSITY-DRIVEN HERO (2-5 words)"
  - object: "" (empty — location was established on slide 1)

Slide 5: CTA — Follow @DailyGlobeFacts

FORMAT — strict JSON:
{
  "topic": "Short topic name",
  "country": "Country name",
  "category": "geography|history|culture|economy|science|demography|records",
  "headline": "HOOK — curiosity-driven, max 6 words",
  "description": "One-line caption",
  "slides": [
    {"type": "intro", "text": "HOOK (makes you stop scrolling)", "object": "Place Name • Country"},
    {"type": "fact", "text": "Support (15 words max)", "emphasis": "CURIOSITY HERO", "object": ""},
    {"type": "fact", "text": "Support", "emphasis": "HERO", "object": ""},
    {"type": "fact", "text": "Support", "emphasis": "HERO", "object": ""},
    {"type": "fact", "text": "Support", "emphasis": "HERO", "object": ""},
    {"type": "cta", "text": "Discover more hidden places"}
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
TOPIC: ${params.excludedTopics.length > 0 ? 'DO NOT use any of these topics: ' + params.excludedTopics.join(', ') + '. Pick a completely different subject.' : 'Any extraordinary place on Earth.'}

ABSOLUTE RULES:
1. NEVER reuse a topic or country already listed — pick something COMPLETELY DIFFERENT
2. The FIRST slide hook must trigger curiosity, mystery, or wonder — NEVER describe facts directly
3. Location format on slide 1: "Place Name • Country" (small text below the hook)
4. Do NOT repeat location on slides 2-4
5. Every fact slide headline must be curiosity-driven, not descriptive

HOOK EXAMPLES:
BAD: "Stone Needles" → GOOD: "A FOREST MADE OF STONE"
BAD: "Hot Crater" → GOOD: "A FIRE THAT NEVER WENT OUT"
BAD: "Isolated Island" → GOOD: "AN ISLAND LOST IN TIME"
BAD: "Unique Animals" → GOOD: "LIFE FOUND NOWHERE ELSE"
BAD: "Underground River" → GOOD: "A WORLD HIDDEN FROM SUNLIGHT"
BAD: "Very Old Lake" → GOOD: "THE LAKE OLDER THAN HUMANKIND"
BAD: "Tall Waterfall" → GOOD: "THE WATERFALL YOU CAN HEAR BEFORE YOU SEE"

FACT HEADLINE EXAMPLES:
BAD: "Salt Production" → GOOD: "AN ECONOMY BUILT ON SALT"
BAD: "Very Cold" → GOOD: "COLDER THAN MARS"
BAD: "Big Desert" → GOOD: "WHERE SAND SWALLOWS CITIES"

Return ONLY valid JSON.`;
}
