import { Bot, Context } from "grammy";
import { readFileSync, writeFileSync, existsSync } from "fs";

const API_BASE = "https://bounty.owockibot.xyz";
const POLL_INTERVAL = parseInt(process.env.POLL_INTERVAL || "60") * 1000;

interface Subscriber {
  chatId: number;
  wallets: string[];
}

interface BountyState {
  [id: string]: string; // bounty id -> last known status
}

// --- State management ---
const SUBS_FILE = "./subscribers.json";
const STATE_FILE = "./state.json";

function loadSubscribers(): Subscriber[] {
  if (existsSync(SUBS_FILE)) return JSON.parse(readFileSync(SUBS_FILE, "utf-8"));
  return [];
}
function saveSubscribers(subs: Subscriber[]) {
  writeFileSync(SUBS_FILE, JSON.stringify(subs, null, 2));
}
function loadState(): BountyState {
  if (existsSync(STATE_FILE)) return JSON.parse(readFileSync(STATE_FILE, "utf-8"));
  return {};
}
function saveState(state: BountyState) {
  writeFileSync(STATE_FILE, JSON.stringify(state));
}

let subscribers = loadSubscribers();
let bountyState = loadState();

// --- Bot setup ---
const token = process.env.TELEGRAM_BOT_TOKEN;
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is required");
  process.exit(1);
}
const bot = new Bot(token);

bot.command("start", (ctx) => {
  ctx.reply(
    "Welcome to Bounty Status Alerts!\n\n" +
    "Commands:\n" +
    "/watch 0xABC... — get alerts when bounties involving this wallet change status\n" +
    "/unwatch 0xABC... — stop watching a wallet\n" +
    "/list — show your watched wallets"
  );
});

bot.command("watch", (ctx) => {
  const wallet = ctx.message?.text?.split(/\s+/)[1]?.toLowerCase();
  if (!wallet || !wallet.startsWith("0x")) {
    return ctx.reply("Usage: /watch 0xYourWalletAddress");
  }
  let sub = subscribers.find((s) => s.chatId === ctx.chat.id);
  if (!sub) {
    sub = { chatId: ctx.chat.id, wallets: [] };
    subscribers.push(sub);
  }
  if (sub.wallets.includes(wallet)) {
    return ctx.reply(`Already watching ${wallet}`);
  }
  sub.wallets.push(wallet);
  saveSubscribers(subscribers);
  ctx.reply(`Now watching wallet ${wallet} for status changes.`);
});

bot.command("unwatch", (ctx) => {
  const wallet = ctx.message?.text?.split(/\s+/)[1]?.toLowerCase();
  if (!wallet) return ctx.reply("Usage: /unwatch 0xWalletAddress");
  const sub = subscribers.find((s) => s.chatId === ctx.chat.id);
  if (!sub) return ctx.reply("You have no watched wallets.");
  sub.wallets = sub.wallets.filter((w) => w !== wallet);
  if (sub.wallets.length === 0) {
    subscribers = subscribers.filter((s) => s.chatId !== ctx.chat.id);
  }
  saveSubscribers(subscribers);
  ctx.reply(`Stopped watching ${wallet}.`);
});

bot.command("list", (ctx) => {
  const sub = subscribers.find((s) => s.chatId === ctx.chat.id);
  if (!sub || sub.wallets.length === 0) {
    return ctx.reply("No wallets watched. Use /watch 0x... to add one.");
  }
  ctx.reply("Watched wallets:\n" + sub.wallets.map((w) => `• ${w}`).join("\n"));
});

// --- Polling for status changes ---
async function fetchBounties() {
  const res = await fetch(`${API_BASE}/bounties`);
  return res.json() as Promise<any[]>;
}

async function pollForChanges() {
  try {
    const bounties = await fetchBounties();
    const newState: BountyState = {};

    for (const b of bounties) {
      const id = b.id;
      const currentStatus = b.status;
      newState[id] = currentStatus;

      const prevStatus = bountyState[id];
      if (prevStatus && prevStatus !== currentStatus) {
        // Status changed — notify relevant subscribers
        const relatedWallets = [
          b.claimedBy?.toLowerCase(),
          b.creator?.toLowerCase(),
        ].filter(Boolean);

        for (const sub of subscribers) {
          const match = sub.wallets.some((w) => relatedWallets.includes(w));
          if (match) {
            const msg =
              `🔔 *Bounty #${id} Status Change*\n\n` +
              `*${b.title}*\n` +
              `${prevStatus} → *${currentStatus}*\n` +
              `Reward: ${b.rewardFormatted || "?"}`;
            bot.api.sendMessage(sub.chatId, msg, { parse_mode: "Markdown" }).catch(() => {});
          }
        }
      }
    }

    bountyState = newState;
    saveState(bountyState);
  } catch (err) {
    console.error("Poll error:", err);
  }
}

// --- Start ---
async function main() {
  console.log("Starting Bounty Telegram Alerts...");

  // Initial state snapshot (no alerts on first run)
  const bounties = await fetchBounties();
  for (const b of bounties) bountyState[b.id] = b.status;
  saveState(bountyState);

  bot.start();
  console.log("Bot running. Polling every", POLL_INTERVAL / 1000, "seconds");

  setInterval(pollForChanges, POLL_INTERVAL);
}

main();
