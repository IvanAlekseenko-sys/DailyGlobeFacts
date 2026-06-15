import { supabase } from '../db/supabase.js';
import { logger } from '../utils/logger.js';

interface SettingRow {
  key: string;
  value: unknown;
  description: string | null;
}

const cache = new Map<string, unknown>();
let loaded = false;

export async function loadSettings(): Promise<void> {
  const { data, error } = await supabase.from('settings').select('*');
  if (error) {
    logger.error({ error }, 'Failed to load settings');
    return;
  }
  cache.clear();
  for (const row of data as SettingRow[]) {
    cache.set(row.key, row.value);
  }
  loaded = true;
  logger.info({ count: data.length }, 'Settings loaded');
}

export function getSetting<T = unknown>(key: string): T | undefined {
  return cache.get(key) as T | undefined;
}

export async function updateSetting(key: string, value: unknown): Promise<void> {
  const { error } = await supabase
    .from('settings')
    .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw error;
  cache.set(key, value);
  logger.info({ key, value }, 'Setting updated');
}

export function isLoaded(): boolean {
  return loaded;
}

// OpenAI helpers
export function getModel(): string {
  return (getSetting<string>('openai_model') || 'gpt-5.4-mini').replace(/"/g, '');
}

export function getPromptVersion(): string {
  return (getSetting<string>('openai_prompt_version') || 'v1').replace(/"/g, '');
}

// Budget helpers
export function getDailyBudget(): number {
  return getSetting<number>('daily_budget_usd') || 0.20;
}

export function getMonthlyBudget(): number {
  return getSetting<number>('monthly_budget_usd') || 5.00;
}

export function getBudgetAlertThreshold(): number {
  return getSetting<number>('budget_alert_threshold_percent') || 80;
}

// Cost rates per model (USD per 1K tokens)
const COST_RATES: Record<string, { input: number; output: number }> = {
  'gpt-5.4-mini': { input: 0.00015, output: 0.0006 },
  'gpt-5.4': { input: 0.0025, output: 0.01 },
  'gpt-4o-mini': { input: 0.00015, output: 0.0006 },
  'gpt-4o': { input: 0.0025, output: 0.01 },
};

export function calculateCost(model: string, promptTokens: number, completionTokens: number): number {
  const rate = COST_RATES[model] || COST_RATES['gpt-5.4-mini'];
  return (promptTokens * rate.input + completionTokens * rate.output) / 1000;
}

// Budget checking
export interface BudgetCheckResult {
  allowed: boolean;
  dailySpent: number;
  dailyBudget: number;
  monthlySpent: number;
  monthlyBudget: number;
  reason?: string;
}

export async function checkBudget(): Promise<BudgetCheckResult> {
  const dailyBudget = getDailyBudget();
  const monthlyBudget = getMonthlyBudget();

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  // Get today's cost
  const { data: dailyData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', todayStart)
    .is('deleted_at', false);

  const dailySpent = (dailyData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  // Get month's cost
  const { data: monthlyData } = await supabase
    .from('posts')
    .select('generation_cost_usd')
    .gte('generated_at', monthStart)
    .is('deleted_at', false);

  const monthlySpent = (monthlyData || []).reduce(
    (sum: number, row: { generation_cost_usd: number | null }) => sum + (row.generation_cost_usd || 0),
    0
  );

  if (dailySpent >= dailyBudget) {
    return {
      allowed: false,
      dailySpent,
      dailyBudget,
      monthlySpent,
      monthlyBudget,
      reason: `Daily budget exceeded: $${dailySpent.toFixed(4)} / $${dailyBudget}`,
    };
  }

  if (monthlySpent >= monthlyBudget) {
    return {
      allowed: false,
      dailySpent,
      dailyBudget,
      monthlySpent,
      monthlyBudget,
      reason: `Monthly budget exceeded: $${monthlySpent.toFixed(4)} / $${monthlyBudget}`,
    };
  }

  return { allowed: true, dailySpent, dailyBudget, monthlySpent, monthlyBudget };
}
