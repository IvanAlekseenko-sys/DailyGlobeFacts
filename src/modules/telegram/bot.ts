import { Bot, Context, InputFile, InlineKeyboard } from 'grammy';
import * as fs from 'fs';
import * as path from 'path';
import { config } from '../../config/index.js';
import { generateBatch, regenerateHooks } from '../generator/generator.service.js';
import { contentService } from '../content/content.service.js';
import { captionService } from '../content/caption.service.js';
import { carouselService } from '../carousel/carousel.service.js';
import { instagramAuthService } from '../instagram/auth.service.js';
import { instagramPublishService } from '../instagram/publish.service.js';
import { validationService } from '../instagram/validation.service.js';
import { auditService } from '../audit/audit.service.js';
import { queueService } from '../publisher/queue.service.js';
import { schedulerService } from '../scheduler/scheduler.service.js';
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

// In-memory cache of recent post IDs for numbered selection
const recentPostsCache: Map<string, Post[]> = new Map();

// Track reschedule state: chatId -> queueId being rescheduled
const rescheduleState = new Map<string, string>();

function getMainKeyboard(): InlineKeyboard {
  return new InlineKeyboard()
    .text('🔄 Generate', 'cmd_generate')
    .text('📋 List Drafts', 'cmd_list_draft')
    .row()
    .text('📸 Instagram', 'cmd_instagram')
    .text('📅 Queue', 'cmd_queue')
    .row()
    .text('📊 Stats', 'cmd_stats')
    .text('💰 Cost', 'cmd_cost')
    .text('🏦 Budget', 'cmd_budget');
}

function formatPost(post: Post): string {
  const cost = post.generation_cost_usd ? `$${post.generation_cost_usd.toFixed(4)}` : '?';
  const captionPreview = post.caption
    ? `\n📝 Caption (v${post.caption_version}):\n${post.caption}`
    : '\n📝 Caption: not generated';
  const tags = post.hashtags?.length ? `\n🏷 ${post.hashtags.slice(0, 5).join(', ')}${post.hashtags.length > 5 ? ` +${post.hashtags.length - 5}` : ''}` : '';
  return [
    `*${post.headline}*`,
    '',
    `📁 ${post.category}`,
    post.country ? `🏳 ${post.country}` : '',
    `📊 ${post.status}`,
    post.source_name ? `✅ ${post.source_name}` : '',
    `🤖 ${post.openai_model}`,
    `🔢 ${post.token_count || 0} tokens`,
    `💰 ${cost}`,
    captionPreview,
    tags,
    `🆔 \`${post.id}\``,
  ].filter(Boolean).join('\n');
}

// =================== /start ===================

bot.command('start', (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');
  return ctx.reply(
    'DailyGlobeFacts Bot\n\nВыбери действие:',
    { reply_markup: getMainKeyboard() }
  );
});

// =================== Inline button handlers ===================

bot.callbackQuery('cmd_generate', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const budget = await checkBudget();
  if (!budget.allowed) {
    return ctx.reply(
      `Бюджет превышен!\n\n` +
      `Дневной: $${budget.dailySpent.toFixed(4)} / $${budget.dailyBudget}\n` +
      `Месячный: $${budget.monthlySpent.toFixed(4)} / $${budget.monthlyBudget}\n\n` +
      `Генерация отменена.`
    );
  }

  await ctx.reply('Генерирую 1 пост...');

  try {
    const { batchId, posts } = await generateBatch(1);

    if (posts.length === 0) {
      return ctx.reply('Не удалось сгенерировать. Проверь логи.');
    }

    const post = posts[0];
    await ctx.reply(
      `✅ Готово!\n\n${formatPost(post)}`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('📋 Review', `select:${post.id}`)
          .text('👁 Preview', `preview:${post.id}`)
          .row()
          .text('📝 Caption', `caption:${post.id}`)
          .text('🔨 Render', `render:${post.id}`)
          .row()
          .text('🔄 Generate More', 'cmd_generate')
          .text('📋 List', 'cmd_list_draft'),
      }
    );
  } catch (error) {
    logger.error({ error }, 'Generate failed');
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

bot.callbackQuery('cmd_list_draft', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const posts = await contentService.getByStatus('draft');

  if (posts.length === 0) {
    return ctx.reply('Нет draft постов.', {
      reply_markup: getMainKeyboard(),
    });
  }

  recentPostsCache.set(ctx.from!.id.toString(), posts.slice(0, 10));

  const lines = [
    `📋 Draft постов: ${posts.length}`,
    '',
    ...posts.slice(0, 10).map((p, i) =>
      `${i + 1}. ${p.headline} — ${p.country || '?'}`
    ),
  ];

  // Build inline keyboard with numbered buttons
  const buttons: InlineKeyboard = new InlineKeyboard();
  for (let i = 0; i < Math.min(posts.length, 10); i++) {
    buttons.text(`${i + 1}`, `select:${posts[i].id}`);
    if ((i + 1) % 5 === 0 || i === Math.min(posts.length, 10) - 1) {
      buttons.row();
    }
  }
  buttons.text('🔄 Generate', 'cmd_generate').row();

  return ctx.reply(lines.join('\n'), { reply_markup: buttons });
});

// Handle numbered post selection — Full Draft Review Page
bot.callbackQuery(/^select:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];
  const post = await contentService.getById(postId);
  if (!post) return ctx.reply('Пост не найден.');

  // 1. Send cover slide
  try {
    const buffers = await carouselService.renderPreview(postId);
    if (buffers.length > 0) {
      await ctx.replyWithPhoto(
        new InputFile(buffers[0], 'cover.png'),
        { caption: `Слайд 1/${buffers.length}` }
      );
    }
  } catch (e) {
    logger.warn({ postId }, 'Could not render cover slide');
  }

  // 2. Send review summary
  const cost = post.generation_cost_usd ? `$${post.generation_cost_usd.toFixed(4)}` : '?';

  const funFactBlock = post.fun_fact
    ? `💡 Fun Fact:\n${post.fun_fact}`
    : '';

  const captionBlock = post.caption
    ? `📝 Caption (v${post.caption_version}):\n${post.caption}`
    : '📝 Caption: не сгенерирован';

  const hashtags = post.hashtags?.length
    ? `🏷 ${post.hashtags.join(', ')}`
    : '🏷 нет хэштегов';

  const summary = [
    `*${post.headline}*`,
    '',
    `📍 ${post.country_flag || ''} ${post.topic}${post.country ? ', ' + post.country : ''}`,
    `📁 ${post.category} | 📊 ${post.status}`,
    `🤖 ${post.openai_model} | 💰 ${cost}`,
    `📑 ${post.slides?.length || 0} слайдов`,
  ];

  if (post.music_mood) {
    summary.push(
      '',
      `🎵 Suggested Music`,
      `Mood: ${post.music_mood}`,
      `Genre: ${post.music_genre || 'N/A'}`,
      `Energy: ${'█'.repeat(post.music_energy || 0)}${'░'.repeat(5 - (post.music_energy || 0))} ${post.music_energy || 0}/5`,
    );
  }

  summary.push(
    '',
    funFactBlock,
    captionBlock,
    '',
    hashtags,
  );

  return ctx.reply(summary.join('\n'), {
    parse_mode: 'Markdown',
    reply_markup: new InlineKeyboard()
      .text('📋 Review', `select:${post.id}`)
      .text('👁 Preview', `preview:${post.id}`)
      .row()
      .text('📝 Caption', `caption:${post.id}`)
      .text('🔨 Render', `render:${post.id}`)
      .row()
      .text('🔄 New Images', `newimages:${post.id}`)
      .text('🔄 Regen Hooks', `regenhooks:${post.id}`)
      .row()
      .text('📤 Publish Now', `publish:${post.id}`)
      .text('📅 Put in Queue', `queue_add:${post.id}`)
      .row()
      .text('📋 List', 'cmd_list_draft'),
  });
});

// New images — clear photo cache and re-render with different photos
bot.callbackQuery(/^newimages:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];

  // Clear photo cache
  const cacheDir = path.join(process.cwd(), 'assets', 'cache', 'pexels');
  if (fs.existsSync(cacheDir)) {
    fs.rmSync(cacheDir, { recursive: true, force: true });
    fs.mkdirSync(cacheDir, { recursive: true });
  }

  // Random offset to pick different photos from search results
  const { setNewImageOffset } = await import('../carousel/photo-renderer.js');
  setNewImageOffset(Math.floor(Math.random() * 100));

  await ctx.reply('🔄 Собираю карусель с новыми изображениями...');

  try {
    const imageUrls = await carouselService.buildCarousel(postId);
    const post = await contentService.getById(postId);

    return ctx.reply(
      `✅ Новые изображения загружены!\n\n${post?.headline}`,
      {
        reply_markup: new InlineKeyboard()
          .text('📤 Publish Now', `publish:${postId}`)
          .text('📅 Put in Queue', `queue_add:${postId}`)
          .row()
          .text('📋 Review', `select:${postId}`)
          .text('📋 List', 'cmd_list_draft'),
      }
    );
  } catch (error) {
    logger.error({ error, postId }, 'New images render failed');
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

// Regenerate hooks via button
bot.callbackQuery(/^regenhooks:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];
  await ctx.reply('🔄 Перегенерирую заголовки...');

  try {
    const post = await contentService.getById(postId);
    if (!post) return ctx.reply('Пост не найден.');

    const updated = await regenerateHooks(post);
    if (!updated) return ctx.reply('Ошибка перегенерации.');

    return ctx.reply(
      `✅ Заголовки обновлены!\n\n*${updated.headline}*`,
      {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('👁 All Slides', `preview:${postId}`)
          .text('📝 Caption', `caption:${postId}`)
          .row()
          .text('🔙 Review', `select:${postId}`)
          .text('📋 List', 'cmd_list_draft'),
      }
    );
  } catch (error) {
    logger.error({ error, postId }, 'Regen hooks failed');
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

// Stats via button
bot.callbackQuery('cmd_stats', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const stats = await contentService.getStats();
  const cost = await contentService.getTotalCost();
  const model = getModel();

  const lines = [
    '📊 Статистика:',
    '',
    ...Object.entries(stats).map(([status, count]) => `${status}: ${count}`),
    '',
    `🤖 Модель: ${model}`,
    `💰 Расходы: $${cost.toFixed(4)}`,
  ];

  return ctx.reply(lines.join('\n'), { reply_markup: getMainKeyboard() });
});

bot.callbackQuery('cmd_cost', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const { data: todayData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', todayStart)
    .is('deleted_at', false);

  const todayCost = (todayData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  const { data: monthData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', monthStart)
    .is('deleted_at', false);

  const monthCost = (monthData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  const allTimeCost = await contentService.getTotalCost();

  return ctx.reply(
    [
      '💰 Расходы OpenAI:',
      '',
      `Сегодня: $${todayCost.toFixed(4)}`,
      `Месяц: $${monthCost.toFixed(4)}`,
      `Всё время: $${allTimeCost.toFixed(4)}`,
      '',
      `🤖 Модель: ${getModel()}`,
    ].join('\n'),
    { reply_markup: getMainKeyboard() }
  );
});

bot.callbackQuery('cmd_budget', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const budget = await checkBudget();
  const threshold = getBudgetAlertThreshold();

  const dailyPercent = ((budget.dailySpent / budget.dailyBudget) * 100).toFixed(1);
  const monthlyPercent = ((budget.monthlySpent / budget.monthlyBudget) * 100).toFixed(1);

  return ctx.reply(
    [
      '📊 Бюджет:',
      '',
      `Дневной: $${budget.dailySpent.toFixed(4)} / $${budget.dailyBudget} (${dailyPercent}%)`,
      `Месячный: $${budget.monthlySpent.toFixed(4)} / $${budget.monthlyBudget} (${monthlyPercent}%)`,
      '',
      `⚠️ Порог: ${threshold}%`,
      '',
      budget.allowed ? '✅ В пределах' : '❌ Превышен!',
    ].join('\n'),
    { reply_markup: getMainKeyboard() }
  );
});

// =================== INSTAGRAM ===================

bot.callbackQuery('cmd_instagram', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const { status, auth, daysUntilExpiry } = await instagramAuthService.getStatus();

  if (status === 'connected' && auth) {
    return ctx.reply(
      [
        '📸 Instagram Connection',
        '',
        `Status: ✅ Connected`,
        `Account: @${auth.instagramUsername}`,
        `Page: ${auth.pageName}`,
        `Connected: ${auth.connectedAt.split('T')[0]}`,
        `Expires in: ${daysUntilExpiry} days`,
      ].join('\n'),
      {
        reply_markup: new InlineKeyboard()
          .text('📤 Publish Post', 'cmd_publish_list')
          .row()
          .text('🔌 Disconnect', 'cmd_ig_disconnect'),
      }
    );
  }

  if (status === 'token_expired') {
    return ctx.reply(
      '📸 Instagram Connection\n\n⚠️ Token expired. Reconnect to continue.',
      {
        reply_markup: new InlineKeyboard()
          .url('🔗 Reconnect Instagram', `${config.instagram.oauthRedirectUri.replace('/auth/callback', '')}/auth/instagram?chatId=${ctx.from!.id}`),
      }
    );
  }

  return ctx.reply(
    '📸 Instagram Connection\n\n❌ Not connected.\nClick below to connect:',
    {
      reply_markup: new InlineKeyboard()
        .url('🔗 Connect Instagram', `${config.instagram.oauthRedirectUri.replace('/auth/callback', '')}/auth/instagram?chatId=${ctx.from!.id}`),
    }
  );
});

bot.callbackQuery('cmd_ig_disconnect', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  await instagramAuthService.disconnect();
  return ctx.reply('🔌 Instagram disconnected.', { reply_markup: getMainKeyboard() });
});

bot.callbackQuery('cmd_publish_list', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const renderedPosts = await contentService.getByStatus('rendered');
  if (renderedPosts.length === 0) {
    return ctx.reply('Нет постов для публикации.', { reply_markup: getMainKeyboard() });
  }

  const buttons = new InlineKeyboard();
  for (let i = 0; i < Math.min(renderedPosts.length, 10); i++) {
    buttons.text(`${i + 1}. ${renderedPosts[i].headline.substring(0, 30)}`, `publish:${renderedPosts[i].id}`);
    if ((i + 1) % 2 === 0 || i === Math.min(renderedPosts.length, 10) - 1) {
      buttons.row();
    }
  }
  buttons.text('📋 Back', 'cmd_instagram').row();

  const list = [
    '📤 Выбери пост для публикации:',
    '',
    ...renderedPosts.slice(0, 10).map((p, i) => `${i + 1}. ${p.headline}`),
  ].join('\n');

  return ctx.reply(list, { reply_markup: buttons });
});

bot.callbackQuery(/^publish:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];

  // Pre-check: Instagram connection
  const { status } = await instagramAuthService.getStatus();
  if (status !== 'connected') {
    return ctx.reply('❌ Instagram not connected. Use 📸 Instagram button first.', {
      reply_markup: new InlineKeyboard().text('📸 Instagram', 'cmd_instagram'),
    });
  }

  // Pre-check: permissions
  const { allowed, missingScopes } = await instagramAuthService.checkPublishPermissions();
  if (!allowed) {
    return ctx.reply(`❌ Missing permissions: ${missingScopes.join(', ')}. Reconnect Instagram.`, {
      reply_markup: new InlineKeyboard().text('📸 Instagram', 'cmd_instagram'),
    });
  }

  // Load post and run QA validation
  const post = await contentService.getById(postId);
  if (!post) return ctx.reply('Пост не найден.');

  await ctx.reply('🔍 Running pre-publish QA validation...');

  const qa = await validationService.validateForPublish(post);

  if (!qa.passed) {
    const failed = qa.checks.filter(c => !c.passed);
    const report = [
      '⚠️ QA Validation Issues',
      '',
      ...failed.map(c => `• ${c.name}: ${c.detail || 'failed'}`),
    ].join('\n');
    return ctx.reply(report, {
      reply_markup: new InlineKeyboard()
        .text('🚀 Publish Anyway', `force_publish:${postId}`)
        .row()
        .text('📋 Review', `select:${postId}`)
        .text('📝 Caption', `caption:${postId}`),
    });
  }

  // QA passed — publish
  await ctx.reply('📤 QA passed. Publishing to Instagram...');
    await auditService.publishStarted(postId);

    try {
      const mediaId = await instagramPublishService.publishCarousel(post);
      await contentService.markPublished(postId, mediaId);
      await auditService.publishCompleted(postId, mediaId);

    return ctx.reply(
      `✅ Published!\n\n${post.headline}\nInstagram Media ID: ${mediaId}`,
      { reply_markup: getMainKeyboard() }
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Unknown error';
    logger.error({ error: errMsg, postId }, 'Instagram publish failed');
    await contentService.markFailed(postId, errMsg);
    return ctx.reply(`❌ Publish failed: ${errMsg}`, {
      reply_markup: new InlineKeyboard()
        .text('📸 Instagram', 'cmd_instagram')
        .text('📋 List', 'cmd_list_draft'),
    });
  }
});

// Force publish — bypass QA validation
bot.callbackQuery(/^force_publish:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];
  const post = await contentService.getById(postId);
  if (!post) return ctx.reply('Пост не найден.');

  await ctx.reply('🚀 Force publishing (QA bypassed)...');
  await auditService.publishStarted(postId);

  try {
    const mediaId = await instagramPublishService.publishCarousel(post);
    await contentService.markPublished(postId, mediaId);
    await auditService.publishCompleted(postId, mediaId);

    return ctx.reply(
      `✅ Published!\n\n${post.headline}\nInstagram Media ID: ${mediaId}`,
      { reply_markup: getMainKeyboard() }
    );
  } catch (error) {
    const errMsg = error instanceof Error ? error.message : 'Unknown error';
    logger.error({ error: errMsg, postId }, 'Force publish failed');
    await contentService.markFailed(postId, errMsg);
    await auditService.publishFailed(postId, errMsg);
    return ctx.reply(`❌ Publish failed: ${errMsg}`, {
      reply_markup: new InlineKeyboard()
        .text('📸 Instagram', 'cmd_instagram')
        .text('📋 List', 'cmd_list_draft'),
    });
  }
});

// Preview via button
bot.callbackQuery(/^preview:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];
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

// Caption via button
bot.callbackQuery(/^caption:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];
  await ctx.reply('📝 Генерирую caption...');

  try {
    const post = await contentService.getById(postId);
    if (!post) return ctx.reply('Пост не найден.');

    const caption = await captionService.generate(post);

    const lines = [
      `📝 Caption v${caption.version}:`,
      '',
      caption.caption,
    ];

    if (caption.engagement_question) {
      lines.push('', `💬 ${caption.engagement_question}`);
    }

    lines.push(
      '',
      `🏷 ${caption.hashtags.join(', ')}`,
      `⭐ Hook score: ${caption.hook_score || '?'}`,
      `💰 $${(caption.generation_cost_usd || 0).toFixed(4)}`,
    );

    return ctx.reply(lines.join('\n'), {
      reply_markup: new InlineKeyboard()
        .text('🔄 Regenerate', `caption:${postId}`)
        .text('👁 Preview', `preview:${postId}`)
        .row()
        .text('🔨 Render', `render:${postId}`)
        .text('📋 List', 'cmd_list_draft'),
    });
  } catch (error) {
    logger.error({ error, postId }, 'Caption failed');
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

// Render via button
bot.callbackQuery(/^render:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];
  await ctx.reply('Собираю карусель...');

  try {
    const imageUrls = await carouselService.buildCarousel(postId);
    const post = await contentService.getById(postId);

    const summary = [
      '✅ Карусель собрана!',
      '',
      `${post?.headline}`,
      `📁 ${post?.category}`,
      '',
      'Изображения:',
      ...imageUrls.map((url, i) => `${i + 1}. ${url}`),
    ].join('\n');

    return ctx.reply(summary, {
      reply_markup: new InlineKeyboard()
        .text('📤 Publish Now', `publish:${postId}`)
        .text('📅 Put in Queue', `queue_add:${postId}`)
        .row()
        .text('📋 Review', `select:${postId}`)
        .text('📋 List', 'cmd_list_draft'),
    });
  } catch (error) {
    logger.error({ error, postId }, 'Render failed');
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

// =================== QUEUE ===================

// Add to queue via button
bot.callbackQuery(/^queue_add:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match![1];
  try {
    await queueService.addToQueue(postId);
    return ctx.reply('📅 Добавлено в очередь!', {
      reply_markup: new InlineKeyboard()
        .text('📅 Queue', 'cmd_queue')
        .text('🚀 Publish Now', `publish:${postId}`),
    });
  } catch (error) {
    return ctx.reply(`Ошибка: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
});

bot.callbackQuery('cmd_queue', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const entries = await queueService.getQueue();

  if (entries.length === 0) {
    return ctx.reply('📅 Queue is empty.\n\nNo posts scheduled for publishing.', {
      reply_markup: getMainKeyboard(),
    });
  }

  const lines = [
    `📅 Publish Queue (${entries.length} posts)`,
    '',
    ...entries.map((e, i) => {
      const status = e.status === 'queued' ? '⏳' : e.status === 'publishing' ? '📤' : e.status === 'published' ? '✅' : '❌';
      const time = e.scheduled_at
        ? new Date(e.scheduled_at).toLocaleString('ru-RU', { timeZone: config.app.tz, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        : 'ASAP';
      return `${i + 1}. ${status} ${e.post?.headline || '?'}\n   🕗 ${time}`;
    }),
  ];

  const buttons = new InlineKeyboard();
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].status === 'queued') {
      buttons.text(`${i + 1}`, `q_select:${entries[i].id}`);
    }
  }
  buttons.row();
  buttons.text('📋 Back', 'cmd_list_draft').row();

  return ctx.reply(lines.join('\n'), { reply_markup: buttons });
});

bot.callbackQuery(/^q_select:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const queueId = ctx.match![1];

  return ctx.reply('Queue item selected:', {
    reply_markup: new InlineKeyboard()
      .text('⬆️ Move Up', `q_up:${queueId}`)
      .text('⬇️ Move Down', `q_down:${queueId}`)
      .row()
      .text('🚀 Publish Now', `q_now:${queueId}`)
      .text('🕗 Reschedule', `q_reschedule:${queueId}`)
      .row()
      .text('🗑 Remove', `q_remove:${queueId}`)
      .text('🔙 Back to Queue', 'cmd_queue'),
  });
});

bot.callbackQuery(/^q_up:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');
  await queueService.moveUp(ctx.match![1]);
  return ctx.reply('⬆️ Moved up', { reply_markup: new InlineKeyboard().text('🔙 Queue', 'cmd_queue') });
});

bot.callbackQuery(/^q_down:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');
  await queueService.moveDown(ctx.match![1]);
  return ctx.reply('⬇️ Moved down', { reply_markup: new InlineKeyboard().text('🔙 Queue', 'cmd_queue') });
});

bot.callbackQuery(/^q_now:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const queueId = ctx.match![1];
  await ctx.reply('🚀 Publishing now...');

  try {
    const entries = await queueService.getQueue();
    const entry = entries.find(e => e.id === queueId);
    if (!entry) return ctx.reply('Queue entry not found.');

    const success = await schedulerService.publishEntry(entry);
    if (success) {
      return ctx.reply('✅ Published!', { reply_markup: getMainKeyboard() });
    } else {
      return ctx.reply('❌ Publish failed.', { reply_markup: new InlineKeyboard().text('🔙 Queue', 'cmd_queue') });
    }
  } catch (error) {
    return ctx.reply(`❌ ${error instanceof Error ? error.message : 'Unknown error'}`, {
      reply_markup: new InlineKeyboard().text('🔙 Queue', 'cmd_queue'),
    });
  }
});

bot.callbackQuery(/^q_reschedule:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const queueId = ctx.match![1];
  rescheduleState.set(ctx.from!.id.toString(), queueId);

  return ctx.reply(
    '🕗 Send the new date and time in format:\n`YYYY-MM-DD HH:MM`\n\nExample: `2026-07-15 20:00`',
    {
      parse_mode: 'Markdown',
      reply_markup: new InlineKeyboard().text('❌ Cancel', 'cmd_cancel_reschedule'),
    }
  );
});

bot.callbackQuery('cmd_cancel_reschedule', async (ctx) => {
  await ctx.answerCallbackQuery();
  rescheduleState.delete(ctx.from!.id.toString());
  return ctx.reply('❌ Reschedule cancelled.', { reply_markup: new InlineKeyboard().text('🔙 Queue', 'cmd_queue') });
});

bot.callbackQuery(/^q_remove:(.+)$/, async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  await queueService.removeFromQueue(ctx.match![1]);
  return ctx.reply('🗑 Removed from queue', { reply_markup: new InlineKeyboard().text('🔙 Queue', 'cmd_queue') });
});


bot.callbackQuery('cmd_categories', async (ctx) => {
  await ctx.answerCallbackQuery();
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const balance = await contentService.getCategoryBalance();

  const lines = [
    '📁 Категории:',
    '',
    ...Object.entries(balance)
      .sort((a, b) => b[1] - a[1])
      .map(([cat, count]) => `${cat}: ${count}`),
  ];

  return ctx.reply(lines.join('\n'), { reply_markup: getMainKeyboard() });
});

// =================== Legacy commands (still work) ===================

bot.command('generate', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const args = ctx.match?.toString().trim();
  const count = Math.min(Math.max(parseInt(args || '1') || 1, 1), 20);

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
      await ctx.reply(formatPost(post), {
        parse_mode: 'Markdown',
        reply_markup: new InlineKeyboard()
          .text('📋 Review', `select:${post.id}`)
          .text('👁 Preview', `preview:${post.id}`)
          .row()
          .text('📝 Caption', `caption:${post.id}`)
          .text('🔨 Render', `render:${post.id}`),
      });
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

  recentPostsCache.set(ctx.from!.id.toString(), posts.slice(0, 10));

  const lines = [
    `📋 Посты (${status}): ${posts.length}`,
    '',
    ...posts.slice(0, 10).map((p, i) =>
      `${i + 1}. ${p.headline} — ${p.country || '?'}`
    ),
  ];

  const buttons = new InlineKeyboard();
  for (let i = 0; i < Math.min(posts.length, 10); i++) {
    buttons.text(`${i + 1}`, `select:${posts[i].id}`);
    if ((i + 1) % 5 === 0 || i === Math.min(posts.length, 10) - 1) {
      buttons.row();
    }
  }

  return ctx.reply(lines.join('\n'), { reply_markup: buttons });
});

bot.command('preview', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const postId = ctx.match?.toString().replace(/^ID:\s*/i, '').trim();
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

  const postId = ctx.match?.toString().replace(/^ID:\s*/i, '').trim();
  if (!postId) return ctx.reply('Использование: /render <post_id>');

  await ctx.reply('Собираю карусель и загружаю в Storage...');

  try {
    const imageUrls = await carouselService.buildCarousel(postId);

    const post = await contentService.getById(postId);
    const summary = [
      '✅ Карусель собрана!',
      '',
      `${post?.headline}`,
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
    `🤖 Модель: ${model}`,
    `💰 Расходы: $${cost.toFixed(4)}`,
  ];

  return ctx.reply(lines.join('\n'));
});

bot.command('categories', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const balance = await contentService.getCategoryBalance();

  const lines = [
    '📁 Категории:',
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

  const { data: todayData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', todayStart)
    .is('deleted_at', false);

  const todayCost = (todayData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  const { data: monthData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', monthStart)
    .is('deleted_at', false);

  const monthCost = (monthData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  const allTimeCost = await contentService.getTotalCost();

  const lines = [
    '💰 Расходы OpenAI:',
    '',
    `Сегодня: $${todayCost.toFixed(4)}`,
    `Месяц: $${monthCost.toFixed(4)}`,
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
    '📊 Бюджет:',
    '',
    `Дневной: $${budget.dailySpent.toFixed(4)} / $${budget.dailyBudget} (${dailyPercent}%)`,
    `Месячный: $${budget.monthlySpent.toFixed(4)} / $${budget.monthlyBudget} (${monthlyPercent}%)`,
    '',
    `⚠️ Порог: ${threshold}%`,
    '',
    budget.allowed ? '✅ В пределах бюджета' : '❌ Бюджет превышен!',
  ];

  return ctx.reply(lines.join('\n'));
});

bot.command('queue', async (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');

  const entries = await queueService.getQueue();

  if (entries.length === 0) {
    return ctx.reply('📅 Queue is empty.', { reply_markup: getMainKeyboard() });
  }

  const lines = [
    `📅 Publish Queue (${entries.length})`,
    '',
    ...entries.map((e, i) => {
      const status = e.status === 'queued' ? '⏳' : e.status === 'publishing' ? '📤' : e.status === 'published' ? '✅' : '❌';
      const time = e.scheduled_at
        ? new Date(e.scheduled_at).toLocaleString('ru-RU', { timeZone: config.app.tz, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
        : 'ASAP';
      return `${i + 1}. ${status} ${e.post?.headline || '?'}\n   🕗 ${time}`;
    }),
  ];

  const buttons = new InlineKeyboard();
  for (let i = 0; i < entries.length; i++) {
    if (entries[i].status === 'queued') {
      buttons.text(`${i + 1}`, `q_select:${entries[i].id}`);
    }
  }
  buttons.row();
  buttons.text('📋 Back', 'cmd_list_draft').row();

  return ctx.reply(lines.join('\n'), { reply_markup: buttons });
});

// /help — MUST be before bot.on('message:text')
bot.command('help', (ctx) => {
  if (!isAdmin(ctx)) return ctx.reply('Access denied');
  return ctx.reply(
    [
      '*DailyGlobeFacts Bot — Команды*',
      '',
      '/start — Главное меню',
      '/help — Все команды',
      '/generate — Генерировать посты',
      '/list — Список постов',
      '/queue — Очередь публикации',
      '/preview ID — Превью карусели',
      '/render ID — Собрать карусель',
      '/stats — Статистика',
      '/cost — Расходы OpenAI',
      '/budget — Бюджет',
      '/categories — Баланс категорий',
    ].join('\n'),
    { parse_mode: 'Markdown', reply_markup: getMainKeyboard() }
  );
});

// Handle reschedule date input — MUST be after all command handlers
bot.on('message:text', async (ctx) => {
  if (!isAdmin(ctx)) return;
  const text = ctx.message.text.trim();
  const chatId = ctx.from!.id.toString();
  const dateMatch = text.match(/^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2})$/);
  if (dateMatch) {
    const [, date, time] = dateMatch;
    const scheduledAt = new Date(`${date}T${time}:00`).toISOString();
    const queueId = rescheduleState.get(chatId);
    if (queueId) {
      await queueService.reschedule(queueId, scheduledAt);
      rescheduleState.delete(chatId);
      await ctx.reply(`✅ Перенесено на ${date} ${time}`, { reply_markup: new InlineKeyboard().text('📅 Queue', 'cmd_queue') });
    } else {
      await ctx.reply(`✅ Время ${date} ${time} зарегистрировано`);
    }
  }
});

export { bot };
