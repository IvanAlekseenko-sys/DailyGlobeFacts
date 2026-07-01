import { Router } from 'express';
import { supabase } from '../db/supabase.js';
import { isLoaded } from '../db/settings.js';
import { instagramAuthService } from '../modules/instagram/auth.service.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  const components: Record<string, { status: string; detail?: string }> = {};

  // Settings loaded
  components.settings = { status: isLoaded() ? 'ok' : 'not loaded' };

  // Supabase connectivity
  try {
    const { error } = await supabase.from('settings').select('key').limit(1);
    components.supabase = { status: error ? 'error' : 'ok', detail: error?.message };
  } catch (err: any) {
    components.supabase = { status: 'error', detail: err.message };
  }

  // Instagram
  try {
    const { status, daysUntilExpiry } = await instagramAuthService.getStatus();
    components.instagram = {
      status,
      detail: status === 'connected' ? `${daysUntilExpiry} days until expiry` : undefined,
    };
  } catch (err: any) {
    components.instagram = { status: 'error', detail: err.message };
  }

  const allOk = Object.values(components).every(c => c.status === 'ok' || c.status === 'connected');
  const statusCode = allOk ? 200 : 503;

  res.status(statusCode).json({
    status: allOk ? 'ok' : 'degraded',
    ts: Date.now(),
    components,
  });
});
