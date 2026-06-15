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
