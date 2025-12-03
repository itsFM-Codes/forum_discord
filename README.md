# Forum Moderator Discord Bot

A production-ready Discord bot for forum and server moderation with advanced auto-moderation and logging.

## ✨ Features

- **Moderation Commands**: warn, mute, kick, ban, softban, purge with infraction tracking
- **Forum Management**: Lock/unlock threads, slowmode control
- **Auto-Moderation**: Spam, invites, bad words, caps, mention spam detection
- **Logging**: Automatic logs for forum activity, moderation actions, and auto-mod triggers
- **Persistent Scheduling**: Timed mutes/bans that survive restarts
- **User Reports**: Report system with mod notifications

## 🚀 Quick Start

1. Get bot token from [Discord Developer Portal](https://discord.com/developers/applications)
2. Enable Gateway Intents: **Server Members**, **Message Content**, **Guild Moderation**
3. Fill in `.env` file with your credentials
4. Run commands:
   ```powershell
   npm install
   npm run prisma:generate
   npm run prisma:migrate
   npm run deploy-commands
   npm run dev
   ```

## 🎯 Commands

**Setup (Admin)**
- `/setlogchannel` - Set mod log channel (required for logging)
- `/setmodrole` - Set moderator role
- `/automod` - Configure auto-moderation rules

**Moderation**
- `/warn` `/mute` `/unmute` `/kick` `/ban` `/softban` `/purge`
- `/infractions` - View user infractions
- `/clearinfractions` - Clear user record

**Forum**
- `/lockthread` `/unlockthread` `/slowmode` `/report`

## 🔧 Configuration

After bot starts, run these commands in Discord:

```
/setlogchannel channel:#mod-logs
/setmodrole role:@Moderator
/automod spam enabled:True
```

## 🛠️ Development

```powershell
npm test              # Run test suite
npm run dev           # Start with hot reload
npm run lint          # Check code quality
npm run format        # Format code
npm run prisma:studio # View database
```

## 📝 Environment Variables

Required in `.env`:
```env
DISCORD_TOKEN=your_bot_token
CLIENT_ID=your_client_id
DEV_GUILD_ID=your_test_server_id  # Optional, for faster testing
DATABASE_URL="file:./dev.db"
NODE_ENV=development
```

## 🔐 Required Bot Permissions

- View Channels, Send Messages, Embed Links
- Manage Messages, Read Message History
- Moderate Members, Kick Members, Ban Members
- Manage Threads

**Invite URL:**
```
https://discord.com/api/oauth2/authorize?client_id=YOUR_CLIENT_ID&permissions=1099511631094&scope=bot%20applications.commands
```

## 🐛 Troubleshooting

**Commands not showing?**
- Re-run `npm run deploy-commands`
- Use `DEV_GUILD_ID` for instant updates during testing

**"Used disallowed intents" error?**
- Enable required Gateway Intents in Discord Developer Portal

**Auto-mod not working?**
- Check `/automod status`
- Verify bot has `ManageMessages` permission

## 📚 Tech Stack

- discord.js v14, TypeScript, Prisma ORM
- SQLite (dev) / PostgreSQL (production)
- ESLint, Prettier, node-cron

## 📄 License

MIT License
