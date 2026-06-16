# AI Context

## Project Mission

**DailyGlobeFacts** — образовательный Instagram-аккаунт с интересными фактами о странах мира.

**Цель:** Долгосрочный архив публикаций с достоверными фактами, проверяемыми источниками.

## Target Audience

- Любители географии и путешествий
- Студенты и преподаватели
- Любопытные люди 18-45 лет
- Англоязычная аудитория

## Content Format

### Instagram Carousel (5-7 слайдов)

1. **Intro** — Заголовок + 🌍 эмодзи
2. **Fact 1-4** — Удивительные факты с ключевыми словами
3. **CTA** — "Follow @DailyGlobeFacts for more!"

### Размеры

- 1080 x 1080 пикселей (квадрат)
- PNG формат
- Градиентные фоны по категориям

## Categories

| Категория | Описание | Примеры |
|-----------|----------|---------|
| `geography` | География, ландшафты | Озёра, горы, острова |
| `history` | История, цивилизации | Империи, изобретения |
| `culture` | Культура, традиции | Фестивали, еда, языки |
| `economy` | Экономика, промышленность | ВВП, торговля |
| `science` | Наука, открытия | Космос, биология |
| `demography` | Демография, население | Старение, миграция |
| `records` | Рекорды, суперлативы | Крупнейший, древнейший |

## Content Style

### Заголовки (Instagram-style)

**Хорошо:**
- "Why Iceland Has No Mosquitoes"
- "The Country That Has More Sheep Than People"
- "Why Japan Is Losing Population Every Year"

**Плохо (слишком академически):**
- "Why Italy is one of the oldest countries in the world"

### Тон

- Любопытный, цепляющий
- Образовательный, но увлекательный
- Без политических заявлений
- Без спорных утверждений

## Generation Rules

1. **Только английский** — весь контент на английском
2. **Уникальность** — уникальная страна и категория в батче
3. **Источники** — каждый факт с источником
4. **Проверяемость** — только верифицируемые факты

## Model Configuration

### Default: GPT-5.4-mini

Модель хранится в таблице `settings`, не захардкожена:

```sql
-- Смена модели без деплоя
UPDATE settings SET value = '"gpt-5.4"' WHERE key = 'openai_model';
```

### Budget Control

| Настройка | Значение | Описание |
|-----------|----------|----------|
| `daily_budget_usd` | $0.20 | Дневной лимит |
| `monthly_budget_usd` | $5.00 | Месячный лимит |
| `budget_alert_threshold_percent` | 80% | Порог уведомления |

## Key Files

| Файл | Назначение |
|------|-----------|
| `src/modules/generator/prompts.ts` | Промпты для OpenAI |
| `src/modules/generator/generator.service.ts` | Вызовы OpenAI API |
| `src/db/settings.ts` | Конфигурация модели, бюджет, стоимость |
| `src/modules/content/content.types.ts` | TypeScript интерфейсы |
| `src/modules/telegram/bot.ts` | Telegram бот команды |
| `src/modules/carousel/renderer.ts` | Canvas рендеринг |

## Architecture Decisions

1. **Supabase new key system** — Используем Publishable/Secret ключи вместо anon/service_role
2. **Settings table** — Конфигурация в БД, не в коде (модель, бюджет, настройки)
3. **Soft delete** — Посты не удаляются, а помечаются как deleted
4. **Batch generation** — Параллельная генерация с дедупликацией
5. **Canvas для рендеринга** — Быстрее Puppeteer, без браузера
6. **grammy для Telegram** — Современный, типизированный

## How to Continue Development

1. **Начни с README.md** — обзор проекта
2. **Читай ARCHITECTURE.md** — понимание системы
3. **Проверь ROADMAP.md** — что осталось сделать
4. **Смотри src/** — актуальный код
5. **Тестируй через Telegram** — основной интерфейс

## Current State (June 2026)

- ✅ Генерация контента работает
- ✅ Telegram бот работает
- ✅ Рендеринг каруселей работает
- ✅ Budget control работает
- ⏳ Instagram интеграция (не начата)
- ⏳ Cron задачи (не начаты)
- ⏳ Очереди (optional, не начаты)
