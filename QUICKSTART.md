# Quick Start Guide

## Prerequisites

- Node.js 18+
- Discord Bot Token ([Discord Developer Portal](https://discord.com/developers/applications))
- Server with Forum Channels enabled

## Setup

1. **Clone and Install**
   ```bash
   git clone <repo>
   cd forum_discord
   npm install
   ```

2. **Configure Environment**
   ```env
   DISCORD_TOKEN=your_bot_token
   DISCORD_CLIENT_ID=your_client_id
   DATABASE_URL=file:./dev.db
   ```

3. **Initialize Database**
   ```bash
   npm run db:push
   ```

4. **Deploy Commands**
   ```bash
   npm run deploy
   ```

5. **Start Bot**
   ```bash
   npm run dev
   ```

## Enable Gateway Intents

In [Discord Developer Portal](https://discord.com/developers/applications):
- Bot → Privileged Gateway Intents
- Enable: `Server Members Intent`, `Message Content Intent`

## First-Time Configuration

Run in your Discord server:
```
/settings setup
```

This creates default guild settings. Customize with:
- `/settings forumchannel <channel>` - Set forum channel
- `/settings modchannel <channel>` - Set mod log channel
- `/automod add` - Configure auto-moderation rules

## Essential Commands

**Moderation**
- `/warn @user <reason>` - Issue warning
- `/mute @user <duration> <reason>` - Temporary mute
- `/ban @user <duration> <reason>` - Ban user
- `/kick @user <reason>` - Kick user

**Forum**
- `/pin <thread>` - Pin thread
- `/archive <thread>` - Archive thread
- `/tag <thread> <tags>` - Add tags

**Info**
- `/whois @user` - View user info & infractions
- `/threadinfo <thread>` - View thread details

## Auto-Moderation

Available rule types:
- `spam` - Detect repeated messages
- `caps` - Excessive uppercase
- `mentions` - Mass mentions
- `links` - Filter URLs
- `words` - Blacklist words

Create rules with `/automod add`.

## Testing

```bash
npm test
```

Runs 14 tests covering database, auto-mod, and logging.

## Production Deployment

Use PostgreSQL for production:

```env
DATABASE_URL=postgresql://user:password@host:5432/dbname
```

Deploy with:
- Docker: `docker-compose up -d`
- Heroku: Push with Procfile
- VPS: Use PM2 (`pm2 start npm --name forum-bot -- start`)

## Troubleshooting

**Commands not appearing**
- Run `npm run deploy`
- Enable Gateway Intents in Developer Portal
- Check bot has `applications.commands` scope

**Database errors**
- Run `npm run db:push`
- Check `DATABASE_URL` in `.env`

**Bot offline**
- Verify `DISCORD_TOKEN` in `.env`
- Check console for error messages
