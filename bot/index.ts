// CyberAI Academy Telegram bot.
// Run with `npm run bot`. Needs TELEGRAM_BOT_TOKEN; ANTHROPIC_API_KEY turns on the AI tutor.
import dotenv from "dotenv";
import { TelegramApiError, TelegramClient, type TgCallbackQuery, type TgMessage, type TgUpdate } from "./telegram";
import { Tutor } from "./tutor";
import { DEFAULT_CLAUDE_MODEL } from "../claude";
import { checkAnswer, coursesText, randomQuestion } from "./content";

dotenv.config();

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
if (!token) {
  console.error("TELEGRAM_BOT_TOKEN is not set. Put the token from @BotFather in your .env file.");
  process.exit(1);
}

// Optional: comma-separated chat IDs allowed to use the bot. Empty means everyone.
const allowedChats = new Set(
  (process.env.TELEGRAM_ALLOWED_CHAT_IDS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean),
);

const telegram = new TelegramClient(token, process.env.TELEGRAM_API_BASE || undefined);
const tutor = new Tutor(process.env.ANTHROPIC_API_KEY, process.env.CLAUDE_MODEL?.trim() || DEFAULT_CLAUDE_MODEL);

const COMMANDS = [
  { command: "start", description: "Welcome and what I can do" },
  { command: "courses", description: "List CyberAI Academy courses" },
  { command: "quiz", description: "Answer a certification practice question" },
  { command: "ask", description: "Ask the AI security tutor a question" },
  { command: "reset", description: "Forget our conversation so far" },
  { command: "help", description: "Show the commands" },
];

const HELP_TEXT = [
  "🛡️ CyberAI Academy bot",
  "",
  "/courses – list the courses",
  "/quiz – a certification practice question",
  "/ask <question> – ask the AI security tutor",
  "/reset – start a fresh conversation with the tutor",
  "",
  "You can also just send a message and the tutor will answer.",
].join("\n");

function isAllowed(chatId: number) {
  return allowedChats.size === 0 || allowedChats.has(String(chatId));
}

/** Splits "/ask@MyBot what is DNS" into { command: "ask", args: "what is DNS" }. */
function parseCommand(text: string): { command: string; args: string } | null {
  const match = /^\/([a-zA-Z0-9_]+)(?:@\S+)?(?:\s+([\s\S]*))?$/.exec(text.trim());
  if (!match) return null;
  return { command: match[1].toLowerCase(), args: (match[2] ?? "").trim() };
}

async function askTutor(chatId: number, question: string) {
  await telegram.sendChatAction(chatId, "typing").catch(() => {});
  try {
    await telegram.sendMessage(chatId, await tutor.ask(chatId, question));
  } catch (err) {
    console.error(`Tutor error for chat ${chatId}:`, err);
    await telegram.sendMessage(chatId, "Sorry, the AI tutor ran into a problem. Please try again in a moment.");
  }
}

async function handleMessage(message: TgMessage) {
  const chatId = message.chat.id;
  const text = message.text?.trim();
  if (!text) return;

  if (!isAllowed(chatId)) {
    await telegram.sendMessage(chatId, `This bot is private. Your chat ID is ${chatId}.`);
    return;
  }

  const parsed = parseCommand(text);
  if (!parsed) {
    await askTutor(chatId, text);
    return;
  }

  switch (parsed.command) {
    case "start":
      await telegram.sendMessage(
        chatId,
        `Hi ${message.from?.first_name ?? "there"}! Welcome to CyberAI Academy.\n\n${HELP_TEXT}`,
      );
      break;
    case "help":
      await telegram.sendMessage(chatId, HELP_TEXT);
      break;
    case "courses":
      await telegram.sendMessage(chatId, coursesText());
      break;
    case "quiz": {
      const question = randomQuestion();
      if (!question) {
        await telegram.sendMessage(chatId, "No quiz questions are available yet.");
      } else {
        await telegram.sendMessage(chatId, question.text, { reply_markup: { inline_keyboard: question.keyboard } });
      }
      break;
    }
    case "ask":
      if (!parsed.args) {
        await telegram.sendMessage(chatId, "Add your question after the command, for example:\n/ask What is a firewall?");
      } else {
        await askTutor(chatId, parsed.args);
      }
      break;
    case "reset":
      tutor.reset(chatId);
      await telegram.sendMessage(chatId, "Done. I've forgotten our conversation.");
      break;
    default:
      await telegram.sendMessage(chatId, `I don't know /${parsed.command}.\n\n${HELP_TEXT}`);
  }
}

async function handleCallback(query: TgCallbackQuery) {
  const message = query.message;
  if (!message || !isAllowed(message.chat.id)) {
    await telegram.answerCallbackQuery(query.id);
    return;
  }

  const result = query.data ? checkAnswer(query.data) : null;
  if (!result) {
    await telegram.answerCallbackQuery(query.id, "That question has expired. Send /quiz for a new one.");
    return;
  }

  await telegram.answerCallbackQuery(query.id, result.correct ? "Correct!" : "Not quite");
  // Remove the buttons so the same question can't be answered twice.
  await telegram.editMessageReplyMarkup(message.chat.id, message.message_id).catch(() => {});
  await telegram.sendMessage(message.chat.id, result.feedback);
}

async function handleUpdate(update: TgUpdate) {
  try {
    if (update.message) await handleMessage(update.message);
    else if (update.callback_query) await handleCallback(update.callback_query);
  } catch (err) {
    console.error(`Failed to handle update ${update.update_id}:`, err);
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function main() {
  const me = await telegram.getMe();
  console.log(`Logged in as @${me.username}.`);
  if (!tutor.enabled) console.warn("ANTHROPIC_API_KEY is not set: the AI tutor is off, /courses and /quiz still work.");
  if (allowedChats.size > 0) console.log(`Only these chats can use the bot: ${[...allowedChats].join(", ")}`);

  await telegram.setMyCommands(COMMANDS).catch((err) => console.warn("Could not set the command menu:", err.message));

  const controller = new AbortController();
  let running = true;
  const stop = () => {
    if (!running) return;
    console.log("Stopping…");
    running = false;
    controller.abort();
  };
  process.on("SIGINT", stop);
  process.on("SIGTERM", stop);

  let offset = 0;
  let retryDelay = 1000;
  while (running) {
    try {
      const updates = await telegram.getUpdates(offset, 30, controller.signal);
      retryDelay = 1000;
      for (const update of updates) {
        offset = update.update_id + 1;
        // Handle each update without blocking the polling loop on slow AI replies.
        void handleUpdate(update);
      }
    } catch (err) {
      if (!running) break;
      if (err instanceof TelegramApiError && err.errorCode === 401) {
        console.error("Telegram rejected the token (401). Check TELEGRAM_BOT_TOKEN.");
        process.exit(1);
      }
      if (err instanceof TelegramApiError && err.errorCode === 409) {
        console.error("Telegram says another getUpdates client or a webhook is active (409). " +
          "Stop the other copy of the bot, or remove the webhook, and try again.");
      } else {
        console.error("Polling error:", err instanceof Error ? err.message : err);
      }
      await sleep(retryDelay);
      retryDelay = Math.min(retryDelay * 2, 30_000);
    }
  }
}

main().catch((err) => {
  console.error("Bot failed to start:", err instanceof Error ? err.message : err);
  process.exit(1);
});
