import { Router } from 'express';
import crypto from 'crypto';
import { config } from '../config/index.js';
import { instagramAuthService } from '../modules/instagram/auth.service.js';
import { logger } from '../utils/logger.js';

export const authRouter = Router();

const stateStore = new Map<string, string>(); // state → chatId

const FB_API = 'https://graph.facebook.com/v19.0';
const SCOPES: string = 'pages_show_list,pages_read_engagement,instagram_basic,instagram_content_publish';

// GET /auth/instagram → redirect to Facebook Login
authRouter.get('/instagram', (req, res) => {
  const chatId = (req.query.chatId as string) || '';

  const state = crypto.randomBytes(32).toString('hex');
  stateStore.set(state, chatId);

  // Clean up old states (older than 10 min)
  for (const [key] of stateStore) {
    if (key !== state) stateStore.delete(key);
  }

  const params = new URLSearchParams({
    client_id: config.instagram.appId,
    redirect_uri: config.instagram.oauthRedirectUri,
    response_type: 'code',
    state,
  });

  if (SCOPES) {
    params.set('scope', SCOPES);
  }

  res.redirect(`https://www.facebook.com/v19.0/dialog/oauth?${params}`);
});

// GET /auth/callback → exchange code for tokens
authRouter.get('/callback', async (req, res) => {
  const { code, state, error } = req.query as Record<string, string>;

  if (error) {
    logger.warn({ error }, 'OAuth denied by user');
    res.send('<h2>Authorization cancelled</h2><p>You can close this window.</p>');
    return;
  }

  if (!code || !state || !stateStore.has(state)) {
    res.send('<h2>Invalid request</h2><p>Missing or expired state parameter. Please try again from Telegram.</p>');
    return;
  }

  const chatId = stateStore.get(state)!;
  stateStore.delete(state);

  try {
    // 1. Exchange code → short-lived user token
    const shortTokenRes = await fetch(
      `${FB_API}/oauth/access_token?client_id=${config.instagram.appId}&client_secret=${config.instagram.appSecret}&redirect_uri=${encodeURIComponent(config.instagram.oauthRedirectUri)}&code=${code}`
    );
    const shortData = await shortTokenRes.json() as { access_token?: string; error?: any };
    if (!shortData.access_token) throw new Error(`Short token failed: ${JSON.stringify(shortData.error)}`);

    // 2. Exchange short-lived → long-lived user token (60 days)
    const longTokenRes = await fetch(
      `${FB_API}/oauth/access_token?grant_type=fb_exchange_token&client_id=${config.instagram.appId}&client_secret=${config.instagram.appSecret}&fb_exchange_token=${shortData.access_token}`
    );
    const longData = await longTokenRes.json() as { access_token?: string; expires_in?: number; error?: any };
    if (!longData.access_token) throw new Error(`Long token failed: ${JSON.stringify(longData.error)}`);

    // 3. Find Facebook Pages linked to user
    const pagesRes = await fetch(`${FB_API}/me/accounts?fields=id,name,access_token&access_token=${longData.access_token}`);
    const pagesData = await pagesRes.json() as { data?: Array<{ id: string; name: string; access_token: string }>; error?: any };
    if (!pagesData.data || pagesData.data.length === 0) {
      throw new Error('No Facebook Pages found. Create a Facebook Page and link your Instagram Business account to it.');
    }

    // 4. Find Instagram Business Account linked to a Page
    let igAccountId = '';
    let igUsername = '';
    let pageToken = '';
    let pageName = '';

    for (const page of pagesData.data) {
      const igRes = await fetch(`${FB_API}/${page.id}?fields=instagram_business_account&access_token=${page.access_token}`);
      const igData = await igRes.json() as { instagram_business_account?: { id: string }; error?: any };

      if (igData.instagram_business_account) {
        // Get the IG account username
        const profileRes = await fetch(`${FB_API}/${igData.instagram_business_account.id}?fields=id,username&access_token=${page.access_token}`);
        const profile = await profileRes.json() as { id: string; username: string };

        igAccountId = profile.id;
        igUsername = profile.username;
        pageToken = page.access_token;
        pageName = page.name;
        break;
      }
    }

    if (!igAccountId) {
      throw new Error('No Instagram Business account linked to any Facebook Page. Link your Instagram Business account to a Page first.');
    }

    // 5. Store auth
    const expiresAt = new Date(Date.now() + longData.expires_in! * 1000).toISOString();
    await instagramAuthService.storeAuth({
      userAccessToken: longData.access_token,
      pageAccessToken: pageToken,
      instagramAccountId: igAccountId,
      instagramUsername: igUsername,
      pageName,
      expiresAt,
      connectedAt: new Date().toISOString(),
      scopes: SCOPES ? SCOPES.split(',') : ['public_profile'],
    });

    logger.info({ igUsername, pageName, expiresAt }, 'Instagram connected via OAuth');

    res.send(`
      <html><body style="font-family:sans-serif;text-align:center;padding:40px">
        <h2>✅ Instagram Connected!</h2>
        <p><strong>@${igUsername}</strong> connected via ${pageName}</p>
        <p>Token expires in ${Math.floor(longData.expires_in! / 86400)} days</p>
        <p style="color:#666">Close this window and return to Telegram bot.</p>
      </body></html>
    `);
  } catch (err: any) {
    logger.error({ error: err.message }, 'OAuth callback failed');
    res.send(`
      <html><body style="font-family:sans-serif;text-align:center;padding:40px">
        <h2>❌ Connection Failed</h2>
        <p>${err.message}</p>
        <p style="color:#666">Close this window and try again from Telegram.</p>
      </body></html>
    `);
  }
});
