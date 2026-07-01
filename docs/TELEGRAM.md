# Telegram Bot

## Commands

| Command | Description |
|---------|-------------|
| `/start` | Main menu with inline keyboard |
| `/generate [N]` | Generate N posts (default: 1) |
| `/help` | All commands with descriptions |
| `/list [status]` | List posts by status (default: draft) |
| `/queue` | View/manage publish queue |
| `/preview <id>` | Send all slides as images |
| `/render <id>` | Build carousel, upload to Storage |
| `/stats` | Post count by status |
| `/cost` | OpenAI expenses (today/month/all) |
| `/budget` | Budget limits and usage |
| `/categories` | Category balance |

## Inline Keyboard Flow

### Main Menu (`/start`)
```
🔄 Generate    📋 List Drafts
📸 Instagram   📅 Queue
📊 Stats       💰 Cost     🏦 Budget
```

### After Generate
```
📋 Review    👁 Preview
📝 Caption   🔨 Render
🔄 Generate More   📋 List
```

### Review Page (select:ID)
```
📋 Review → Cover slide + summary + caption + music
Buttons: 📝 Caption | 🔄 Regenerate | 👁 All Slides | 🔨 Render | ✅ Approve | ❌ Reject
```

### After Render
```
📤 Publish to Instagram
📋 Review | 📋 List
```

### Queue Management
```
📅 Queue list with numbered items
Per-item: ⬆️ Move Up | ⬇️ Move Down | 🚀 Publish Now | 🕓 Reschedule | 🗑 Remove
```

## Admin Authorization

Only users in `TELEGRAM_ALLOWED_USERS` env var can access bot commands. Checked via `isAdmin()` on every handler.
