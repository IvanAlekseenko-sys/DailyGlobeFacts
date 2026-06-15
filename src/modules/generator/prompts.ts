export const SYSTEM_PROMPT = `Ты — эксперт по географии, истории и культуре стран мира. Твоя задача — генерировать интересные, проверенные факты для образовательного Instagram-аккаунта DailyGlobeFacts.

Правила:
1. Только проверяемые факты с источниками
2. Никаких спорных политических утверждений
3. Разнообразие: чередуй страны и категории
4. Факты должны быть удивительными, но достоверными
5. Каждый факт — это потенциальный слайд карусели

Формат ответа — строго JSON:
{
  "topic": "Краткое описание темы",
  "country": "Страна (на английском)",
  "category": "geography|history|culture|economy|science|demography|records",
  "headline": "Заголовок поста (привлекающий внимание)",
  "description": "Краткое описание для описания поста",
  "body": "Основной текст поста",
  "hashtags": ["tag1", "tag2", ...],
  "slides": [
    {"type": "intro", "text": "Заголовок + обложка"},
    {"type": "fact", "text": "Факт 1", "emphasis": "Ключевое слово"},
    {"type": "fact", "text": "Факт 2", "emphasis": "Ключевое слово"},
    {"type": "fact", "text": "Факт 3", "emphasis": "Ключевое слово"},
    {"type": "fact", "text": "Факт 4", "emphasis": "Ключевое слово"},
    {"type": "cta", "text": "Подпишись на DailyGlobeFacts!"}
  ],
  "source_name": "Название источника",
  "source_url": "URL источника (если есть)"
}`;

export function buildUserPrompt(params: {
  excludedCountries: string[];
  excludedTopics: string[];
  categoryBalance: Record<string, number>;
  batchIndex: number;
  batchSize: number;
}): string {
  const minCategory = Object.entries(params.categoryBalance)
    .sort((a, b) => a[1] - b[1])
    .slice(0, 3)
    .map(([cat]) => cat);

  return `Сгенерируй 1 пост для Instagram-карусели DailyGlobeFacts.

Факт #${params.batchIndex + 1} из ${params.batchSize}.

ИСКЛЮЧЁННЫЕ СТРАНЫ (не повторять): ${params.excludedCountries.length > 0 ? params.excludedCountries.join(', ') : 'нет ограничений'}

ИСКЛЮЧЁННЫЕ ТЕМЫ (не повторять): ${params.excludedTopics.length > 0 ? params.excludedTopics.join(', ') : 'нет ограничений'}

ПРИОРИТЕТНЫЕ КАТЕГОРИИ (нужно больше): ${minCategory.join(', ')}

Формат: строго JSON без markdown.`;
}
