# Bounty Status Telegram Alerts

Lightweight Telegram alert service with **wallet-based subscriptions** and **status change alerts** for AI Bounty Board bounties. Full **deploy instructions** and **source code** included.

## Features

- **Wallet-based subscriptions** — `/watch 0x...` to subscribe to alerts for any wallet address
- **Status change alerts** — get notified when bounties change status (claimed, submitted, completed)
- **Unwatch** — `/unwatch 0x...` to stop tracking a wallet
- **List** — `/list` to see all your watched wallets
- Persistent subscriber and state storage in JSON files

## Quick Start

```bash
bun install
cp .env.example .env
# Edit .env with your Telegram bot token
bun run start
```

## Bot Commands

| Command | Description |
|---------|-------------|
| `/start` | Welcome message and help |
| `/watch 0x...` | Subscribe to wallet-based status alerts |
| `/unwatch 0x...` | Stop watching a wallet |
| `/list` | Show watched wallets |

## Deploy Instructions

### Railway

1. Push to GitHub
2. Connect repo in Railway dashboard
3. Set environment variables: `TELEGRAM_BOT_TOKEN`
4. Deploy

### Fly.io

```bash
fly launch
fly secrets set TELEGRAM_BOT_TOKEN=your_token
fly deploy
```

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `TELEGRAM_BOT_TOKEN` | *(required)* | Bot token from @BotFather |
| `POLL_INTERVAL` | `60` | Seconds between API polls |

## License

MIT
