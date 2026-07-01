# Instagram API Integration

## Connection Flow

1. User clicks "Connect Instagram" in Telegram
2. Redirected to Facebook Login (OAuth 2.0)
3. Callback exchanges code → short-lived token → long-lived token (60 days)
4. Finds Facebook Page → gets page access token
5. Finds Instagram Business Account linked to Page
6. Stores auth in `settings` table as `instagram_auth`

## Publishing Flow

1. Get page access token from settings
2. For each carousel image: create child media container (`is_carousel_item: true`)
3. Create parent container with `media_type: CAROUSEL`, caption, and children list
4. Poll parent container status until FINISHED
5. Publish via `/{ig-id}/media_publish`

## Token Lifecycle

- **Long-lived user token**: 60 days
- **Page token**: obtained during OAuth, used for publishing
- **Refresh**: daily cron at 03:00, re-exchanges if <7 days to expiry
- **Validation**: before every publish, verify token with `/{ig-id}?fields=id,username`

## Scopes Required

- `instagram_basic` — read profile, media
- `instagram_content_publish` — publish carousels
- `pages_show_list` — find connected pages
- `pages_read_engagement` — read page data

## Rate Limits

- Instagram Graph API: 200 calls/hour per user
- Carousel container creation: async, poll status before publish
- Retry logic: 3 attempts, exponential backoff (5s → 10s → 20s)

## Environment Variables

```
INSTAGRAM_APP_ID=<Facebook App ID>
INSTAGRAM_APP_SECRET=<Facebook App Secret>
OAUTH_REDIRECT_URI=https://dailyglobefacts-production.up.railway.app/auth/callback
OAUTH_STATE_SECRET=<random 64-char string>
```
