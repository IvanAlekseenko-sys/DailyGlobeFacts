import { Bot, Context, InputFile } from 'grammy';
import { config } from '../../config/index.js';
import { generateBatch } from '../generator/generator.service.js';
import { contentService } from '../content/content.service.js';
import { carouselService } from '../carousel/carousel.service.js';
import { Post } from '../content/content.types.js';
import { logger } from '../../utils/logger.js';
import {
  getModel,
  getDailyBudget,
  getMonthlyBudget,
  getBudgetAlertThreshold,
  checkBudget,
} from '../../db/settings.js';
import { supabase } from '../../db/supabase.js';

const bot = new Bot(config.telegram.botToken);

function isAdmin(ctx: Context): boolean {
  const userId = ctx.from?.id?.toString();
  return userId ? config.telegram.allowedUsers.includes(userId) : false;
}

function extractUuid(input: string): string {
  // Strip "ID: " prefix and any surrounding whitespace
  return input.replace(/^ID:\s*/i, '').trim();
}

function formatPost(post: Post): string {
  const cost = post.generation_cost_usd ? `$${post.generation_cost_usd.toFixed(4)}` : '?';
  return [
    `🌍 *${post.headline}*`,
    '',
    `📁 Категория: ${post.category}`,
    post.country ? `🏳️ Страна: ${post.country}` : '',
    `📊 Статус: ${post.status}`,
    post.source_name ? `✅ Источник: ${post.source_name}` : '',
    `🤖 Модель: ${post.openai_model}`,
    `💰 Стоимость: ${cost} (${post.token_count || '?'} токенов)`,
    '',
    `_ID: ${post.id}_`,
  ].filter(Boolean).join('\n');
}

bot.command('start', (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');
  return ctx.reply(
    'DailyGlobeFacts Bot\n\n' +
    'Команды:\n' +
    '/generate [count] — Генерация постов\n' +
    '/list — Список DRAFT постов\n' +
    '/list rendered — Готовые к публикации\n' +
    '/preview <id> — Превью карусели\n' +
    '/render <id> — Собрать карусель\n' +
    '/stats — Статистика\n' +
    '/categories — Баланс категорий\n' +
    '/cost — Расходы OpenAI\n' +
    '/budget — Текущий бюджет'
  );
});

bot.command('generate', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const args = ctx.match?.toString().trim();
  const count = Math.min(Math.max(parseInt(args || '1') || 1, 1), 20);

  // Check budget before generation
  const budget = await checkBudget();
  if (!budget.allowed) {
    return ctx.reply(
      `Бюджет превышен!\n\n` +
      `Дневной: $${budget.dailySpent.toFixed(4)} / $${budget.dailyBudget}\n` +
      `Месячный: $${budget.monthlySpent.toFixed(4)} / $${budget.monthlyBudget}\n\n` +
      `Генерация отменена.`
    );
  }

  await ctx.reply(`Генерирую ${count} пост(ов)... Модель: ${getModel()}`);

  try {
    const { batchId, posts } = await generateBatch(count);

    if (posts.length === 0) {
      return ctx.reply('Не удалось сгенерировать ни одного поста. Проверь логи.');
    }

    const totalCost = posts.reduce((sum, p) => sum + (p.generation_cost_usd || 0), 0);
    const totalTokens = posts.reduce((sum, p) => sum + (p.token_count || 0), 0);

    const summary = [
      `✅ Сгенерировано: ${posts.length}/${count}`,
      `📦 Пачка: ${batchId.slice(0, 8)}`,
      `🤖 Модель: ${getModel()}`,
      `🔢 Токенов: ${totalTokens}`,
      `💰 Стоимость: $${totalCost.toFixed(4)}`,
      '',
      ...posts.map((p, i) => `${i + 1}. ${p.headline}`),
    ].join('\n');

    await ctx.reply(summary);

    for (const post of posts) {
      await ctx.reply(formatPost(post), { parse_mode: 'Markdown' });
    }
  } catch (error) {
    logger.error({ error }, 'Generate command failed');
    return ctx.reply(`Ошибка генерации: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

bot.command('list', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const status = ctx.match?.toString().trim() as any || 'draft';
  const posts = await contentService.getByStatus(status);

  if (posts.length === 0) {
    return ctx.reply(`Нет постов со статусом: ${status}`);
  }

  const list = [
    `📋 Посты (${status}): ${posts.length}`,
    '',
    ...posts.slice(0, 10).map((p, i) =>
      `${i + 1}. ${p.headline} — ${p.country || '?'} (${p.category})\n   ID: ${p.id}`
    ),
  ].join('\n');

  return ctx.reply(list);
});

bot.command('preview', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = extractUuid(ctx.match?.toString() || '');
  if (!postId) return ctx.reply('Использование: /preview <post_id>');

  await ctx.reply('Рендерю превью...');

  try {
    const buffers = await carouselService.renderPreview(postId);

    for (let i = 0; i < buffers.length; i++) {
      await ctx.replyWithPhoto(
        new InputFile(buffers[i], `slide_${i + 1}.png`),
        { caption: `Слайд ${i + 1}/${buffers.length}` }
      );
    }
  } catch (error) {
    logger.error({ error, postId }, 'Preview failed');
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

bot.command('render', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = extractUuid(ctx.match?.toString() || '');
  if (!postId) return ctx.reply('Использование: /render <post_id>');

  await ctx.reply('Собираю карусель и загружаю в Storage...');

  try {
    const imageUrls = await carouselService.buildCarousel(postId);

    const post = await contentService.getById(postId);
    const summary = [
      '✅ Карусель собрана!',
      '',
      `🌍 ${post?.headline}`,
      `📁 ${post?.category}`,
      `📊 Статус: rendered`,
      '',
      'Изображения:',
      ...imageUrls.map((url, i) => `${i + 1}. ${url}`),
    ].join('\n');

    return ctx.reply(summary);
  } catch (error) {
    logger.error({ error, postId }, 'Render failed');
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

bot.command('stats', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const stats = await contentService.getStats();
  const cost = await contentService.getTotalCost();
  const model = getModel();

  const lines = [
    '📊 Статистика:',
    '',
    ...Object.entries(stats).map(([status, count]) => `${status}: ${count}`),
    '',
    `🤖 Текущая модель: ${model}`,
    `💰 Общие расходы: $${cost.toFixed(4)}`,
  ];

  return ctx.reply(lines.join('\n'));
});

bot.command('categories', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const balance = await contentService.getCategoryBalance();

  const lines = [
    '📁 Баланс категорий:',
    '',
    ...Object.entries(balance)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, count]) => `${cat}: ${count}`),
  ];

  return ctx.reply(lines.join('\n'));
});

bot.command('cost', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  // Today
  const { data: todayData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', todayStart)
    .is('deleted_at', false);

  const todayCost = (todayData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  // Month
  const { data: monthData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', monthStart)
    .is('deleted_at', false);

  const monthCost = (monthData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  // All time
  const allTimeCost = await contentService.getTotalCost();

  const lines = [
    '💰 Расходы OpenAI:',
    '',
    `Сегодня: $${todayCost.toFixed(4)}`,
    `Этот месяц: $${monthCost.toFixed(4)}`,
    `Всё время: $${allTimeCost.toFixed(4)}`,
    '',
    `🤖 Модель: ${getModel()}`,
  ];

  return ctx.reply(lines.join('\n'));
});

bot.command('budget', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const budget = await checkBudget();
  const threshold = getBudgetAlertThreshold();

  const dailyPercent = ((budget.dailySpent / budget.dailyBudget) * 100).toFixed(1);
  const monthlyPercent = ((budget.monthlySpent / budget.monthlyBudget) * 100).toFixed(1);

  const lines = [
    '📊 Бюджет OpenAI:',
    '',
    `Дневной: $${budget.dailySpent.toFixed(4)} / $${budget.dailyBudget} (${dailyPercent}%)`,
    `Месячный: $${budget.monthlySpent.toFixed(4)} / $${budget.monthlyBudget} (${monthlyPercent}%)`,
    '',
    `⚠️ Порог уведомления: ${threshold}%`,
    '',
    budget.allowed ? '✅ В пределах бюджета' : '❌ Бюджет превышен!',
  ];

  return ctx.reply(lines.join('\n'));
});

export { bot };
