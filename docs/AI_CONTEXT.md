# AI Context

## Mission

DailyGlobeFacts is an educational Instagram account sharing amazing facts about countries around the world. The goal is to educate and inspire curiosity through **story-based carousels**.

## Story Approach

**Each carousel is ONE story around ONE strongest fact.**

NOT a list of random facts. A mini-narrative that makes people want to swipe.

### Slide Structure

| Slide | Purpose | Rules |
|-------|---------|-------|
| 1. Hook | Stop the scroll | Max 8 words, ALL CAPS, curiosity-driven |
| 2. Main Fact | Explain the core fact | One sentence, one idea |
| 3. Escalation | Make it more interesting | Unexpected detail |
| 4. Comparison | Show scale | "Older than..." / "More than..." |
| 5. Mystery | Why it matters | What's unknown |
| 6. CTA | Follow @DailyGlobeFacts | — |

### Hook Examples

**Good:**
- "OLDER THAN THE PYRAMIDS"
- "WORLD'S LONGEST COASTLINE"
- "WHY SWEDEN BARELY USES CASH"

**Bad (too academic):**
- "Why Malta Is Packed With Mysterious Ancient Temples"

## Categories

| Category | Description |
|----------|-------------|
| `geography` | Physical geography, landscapes |
| `history` | Historical events, ancient civilizations |
| `culture` | Traditions, customs, arts |
| `economy` | Economic facts, industries |
| `science` | Scientific discoveries |
| `demography` | Population, demographics |
| `records` | World records, superlatives |

## Template Design

- **Background:** Dark navy with world map silhouette
- **Branding:** Top-left (globe + DAILYGLOBEFACTS)
- **CTA:** Bottom — "SWIPE FOR MORE →"
- **Dimensions:** 1080x1350 pixels

## Content Rules

1. **English only** — all content in English
2. **One story per carousel** — not 5 random facts
3. **Curiosity-driven** — make people want to swipe
4. **Verified facts** — cite sources
5. **No politics** — avoid controversial claims

## Model Configuration

### Default: GPT-5.4-mini

Stored in `settings` table, not hardcoded:

```sql
-- Change model without deploy
UPDATE settings SET value = '"gpt-5.4"' WHERE key = 'openai_model';
```

### Budget Control

| Setting | Default | Description |
|---------|---------|-------------|
| `daily_budget_usd` | $0.20 | Daily limit |
| `monthly_budget_usd` | $5.00 | Monthly limit |

## Key Files

| File | Purpose |
|------|---------|
| `src/modules/generator/prompts.ts` | Story-based prompts |
| `src/modules/generator/generator.service.ts` | OpenAI calls |
| `src/modules/carousel/renderer.ts` | Template rendering |
| `src/db/settings.ts` | Model, budget, costs |

## Post Statuses

```
DRAFT → APPROVED → RENDERED → SCHEDULED → PUBLISHED
  │        │
  │        └→ REJECTED
  │
  └→ FAILED
```
