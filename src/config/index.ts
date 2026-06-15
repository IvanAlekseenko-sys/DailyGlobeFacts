import dotenv from 'dotenv';
dotenv.config();

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required env var: ${key}`);
  return value;
}

function optional(key: string, fallback: string): string {
  return process.env[key] || fallback;
}

export const config = {
  openai: {
    apiKey: required('OPENAI_API_KEY'),
    model: optional('OPENAI_MODEL', 'gpt-4o-mini'),
    maxTokens: parseInt(optional('OPENAI_MAX_TOKENS', '2000')),
  },
  supabase: {
    url: required('SUPABASE_URL'),
    anonKey: required('SUPABASE_ANON_KEY'),
    serviceRoleKey: required('SUPABASE_SERVICE_ROLE_KEY'),
    storageBucket: optional('SUPABASE_STORAGE_BUCKET', 'ig-carousel'),
  },
  redis: {
    url: required('REDIS_URL'),
  },
  instagram: {
    accessToken: optional('INSTAGRAM_ACCESS_TOKEN', ''),
    businessAccountId: optional('INSTAGRAM_BUSINESS_ACCOUNT_ID', ''),
    appId: optional('INSTAGRAM_APP_ID', ''),
    appSecret: optional('INSTAGRAM_APP_SECRET', ''),
  },
  telegram: {
    botToken: required('TELEGRAM_BOT_TOKEN'),
    chatId: required('TELEGRAM_CHAT_ID'),
    allowedUsers: optional('TELEGRAM_ALLOWED_USERS', '').split(',').filter(Boolean),
  },
  app: {
    nodeEnv: optional('NODE_ENV', 'development'),
    port: parseInt(optional('PORT', '3000')),
    logLevel: optional('LOG_LEVEL', 'info'),
    tz: optional('TZ', 'Europe/Moscow'),
  },
} as const;
