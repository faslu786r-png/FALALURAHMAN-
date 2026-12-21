// Minimal Telegram Bot API client built on Node's global fetch (Node 18+).
// Docs: https://core.telegram.org/bots/api

export interface TgUser {
  id: number;
  first_name: string;
  username?: string;
}

export interface TgChat {
  id: number;
  type: string;
}

export interface TgMessage {
  message_id: number;
  chat: TgChat;
  from?: TgUser;
  text?: string;
}

export interface TgCallbackQuery {
  id: string;
  from: TgUser;
  message?: TgMessage;
  data?: string;
}

export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  callback_query?: TgCallbackQuery;
}

export interface InlineKeyboardButton {
  text: string;
  callback_data: string;
}

export interface SendMessageOptions {
  reply_markup?: { inline_keyboard: InlineKeyboardButton[][] };
}

// Telegram rejects messages longer than 4096 characters.
const MAX_MESSAGE_LENGTH = 4096;

export class TelegramApiError extends Error {
  constructor(
    public readonly method: string,
    public readonly errorCode: number | undefined,
    description: string,
  ) {
    super(`Telegram ${method} failed (${errorCode ?? "no code"}): ${description}`);
  }
}

export class TelegramClient {
  private readonly baseUrl: string;

  constructor(token: string, apiBase = "https://api.telegram.org") {
    this.baseUrl = `${apiBase.replace(/\/+$/, "")}/bot${token}`;
  }

  async call<T>(method: string, params: Record<string, unknown> = {}, signal?: AbortSignal): Promise<T> {
    const res = await fetch(`${this.baseUrl}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal,
    });
    let body: { ok: boolean; result?: T; error_code?: number; description?: string };
    try {
      body = await res.json();
    } catch {
      throw new TelegramApiError(method, res.status, `non-JSON response (HTTP ${res.status})`);
    }
    if (!body.ok) {
      throw new TelegramApiError(method, body.error_code, body.description ?? "unknown error");
    }
    return body.result as T;
  }

  getMe() {
    return this.call<TgUser>("getMe");
  }

  getUpdates(offset: number, timeoutSeconds: number, signal?: AbortSignal) {
    return this.call<TgUpdate[]>(
      "getUpdates",
      { offset, timeout: timeoutSeconds, allowed_updates: ["message", "callback_query"] },
      signal,
    );
  }

  setMyCommands(commands: { command: string; description: string }[]) {
    return this.call<boolean>("setMyCommands", { commands });
  }

  sendChatAction(chatId: number, action: "typing") {
    return this.call<boolean>("sendChatAction", { chat_id: chatId, action });
  }

  answerCallbackQuery(callbackQueryId: string, text?: string) {
    return this.call<boolean>("answerCallbackQuery", { callback_query_id: callbackQueryId, text });
  }

  editMessageReplyMarkup(chatId: number, messageId: number) {
    return this.call<unknown>("editMessageReplyMarkup", {
      chat_id: chatId,
      message_id: messageId,
      reply_markup: { inline_keyboard: [] },
    });
  }

  /** Sends plain text, split into several messages when it is too long. */
  async sendMessage(chatId: number, text: string, options: SendMessageOptions = {}) {
    const parts = splitMessage(text);
    for (let i = 0; i < parts.length; i++) {
      const isLast = i === parts.length - 1;
      await this.call<TgMessage>("sendMessage", {
        chat_id: chatId,
        text: parts[i],
        // Only the last part carries the buttons.
        ...(isLast ? options : {}),
      });
    }
  }
}

/** Splits text into chunks Telegram accepts, preferring line breaks. */
export function splitMessage(text: string, limit = MAX_MESSAGE_LENGTH): string[] {
  const trimmed = text.trim() || "(empty reply)";
  const parts: string[] = [];
  let rest = trimmed;
  while (rest.length > limit) {
    let cut = rest.lastIndexOf("\n", limit);
    if (cut < limit / 2) cut = rest.lastIndexOf(" ", limit);
    if (cut < limit / 2) cut = limit;
    parts.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  parts.push(rest);
  return parts;
}
