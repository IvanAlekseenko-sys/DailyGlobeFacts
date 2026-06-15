import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { config } from '../config/index.js';

export const supabase: SupabaseClient = createClient(
  config.supabase.url,
  config.supabase.serviceRoleKey,
  {
    auth: { persistSession: false },
  }
);
