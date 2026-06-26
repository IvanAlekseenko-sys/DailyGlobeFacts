import { getSetting, updateSetting } from '../../db/settings.js';
import { config } from '../../config/index.js';
import { logger } from '../../utils/logger.js';

const AUTH_KEY = 'instagram_auth';

export interface InstagramAuth {
  userAccessToken: string;
  pageAccessToken: string;
  instagramAccountId: string;
  instagramUsername: string;
  pageName: string;
  expiresAt: string;
  connectedAt: string;
  scopes: string[];
}

type ConnectionStatus = 'connected' | 'disconnected' | 'token_expired';

class InstagramAuthService {

  getAuth(): InstagramAuth | null {
    const data = getSetting<InstagramAuth>(AUTH_KEY);
    if (!data || !data.userAccessToken) return null;
    return data;
  }

  async isConnected(): Promise<boolean> {
    const auth = this.getAuth();
    if (!auth) return false;
    if (new Date(auth.expiresAt) <= new Date()) return false;
    return true;
  }

  async getStatus(): Promise<{ status: ConnectionStatus; auth: InstagramAuth | null; daysUntilExpiry: number | null }> {
    const auth = this.getAuth();
    if (!auth) return { status: 'disconnected', auth: null, daysUntilExpiry: null };

    const msLeft = new Date(auth.expiresAt).getTime() - Date.now();
    const daysLeft = Math.floor(msLeft / 86400000);

    if (daysLeft <= 0) return { status: 'token_expired', auth, daysUntilExpiry: 0 };
    return { status: 'connected', auth, daysUntilExpiry: daysLeft };
  }

  needsRefresh(): boolean {
    const auth = this.getAuth();
    if (!auth) return false;
    const msLeft = new Date(auth.expiresAt).getTime() - Date.now();
    return msLeft < 7 * 86400000;
  }

  async refreshToken(): Promise<void> {
    const auth = this.getAuth();
    if (!auth) throw new Error('No Instagram auth to refresh');

    const url = `https://graph.facebook.com/v19.0/oauth/access_token?` +
      `grant_type=fb_exchange_token` +
      `&client_id=${config.instagram.appId}` +
      `&client_secret=${config.instagram.appSecret}` +
      `&fb_exchange_token=${auth.userAccessToken}`;

    const res = await fetch(url);
    const data = await res.json() as { access_token?: string; expires_in?: number; error?: any };

    if (!data.access_token) {
      throw new Error(`Token refresh failed: ${JSON.stringify(data.error || data)}`);
    }

    const expiresAt = new Date(Date.now() + data.expires_in! * 1000).toISOString();

    await updateSetting(AUTH_KEY, {
      ...auth,
      userAccessToken: data.access_token,
      expiresAt,
    });

    logger.info({ expiresAt }, 'Instagram token refreshed');
  }

  async validateToken(): Promise<{ valid: boolean; username?: string }> {
    const auth = this.getAuth();
    if (!auth) return { valid: false };

    try {
      const res = await fetch(
        `https://graph.facebook.com/v19.0/${auth.instagramAccountId}?fields=id,username&access_token=${auth.pageAccessToken}`
      );
      const data = await res.json() as { id?: string; username?: string; error?: any };

      if (data.error) {
        logger.warn({ error: data.error }, 'Token validation failed');
        return { valid: false };
      }

      return { valid: true, username: data.username };
    } catch (error) {
      logger.error({ error }, 'Token validation error');
      return { valid: false };
    }
  }

  async checkPublishPermissions(): Promise<{ allowed: boolean; missingScopes: string[] }> {
    const auth = this.getAuth();
    if (!auth) return { allowed: false, missingScopes: ['instagram_content_publish'] };

    const requiredScopes = ['instagram_basic', 'instagram_content_publish', 'pages_show_list', 'pages_read_engagement'];
    const missing = requiredScopes.filter(s => !auth.scopes.includes(s));

    return { allowed: missing.length === 0, missingScopes: missing };
  }

  async storeAuth(data: InstagramAuth): Promise<void> {
    await updateSetting(AUTH_KEY, data);
    logger.info({ accountId: data.instagramAccountId, username: data.instagramUsername }, 'Instagram auth stored');
  }

  async disconnect(): Promise<void> {
    await updateSetting(AUTH_KEY, null);
    logger.info('Instagram disconnected');
  }

  getAccountInfo(): { connected: boolean; username: string | null; daysLeft: number | null } {
    const auth = this.getAuth();
    if (!auth) return { connected: false, username: null, daysLeft: null };

    const msLeft = new Date(auth.expiresAt).getTime() - Date.now();
    const daysLeft = Math.max(0, Math.floor(msLeft / 86400000));

    return { connected: true, username: auth.instagramUsername, daysLeft };
  }
}

export const instagramAuthService = new InstagramAuthService();
