// AI tutor for the Telegram bot, using the same Claude setup as server.ts.
import type Anthropic from "@anthropic-ai/sdk";
import { askClaude, createClaudeClient, REFUSAL_TEXT } from "../claude";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

const SYSTEM_PROMPT =
  "You are the CyberAI Academy security tutor, answering in a Telegram chat. " +
  "Explain cyber security, networking, Linux, cloud and AI topics clearly, with practical tips. " +
  "Keep answers short enough to read on a phone. Use plain text, not Markdown tables. " +
  "Only explain offensive techniques at a conceptual, defensive level. " +
  "Reply in the language the user writes in (for example English, Malayalam or Arabic).";

// Turns kept per chat (user + assistant messages), so the tutor remembers recent context.
const MAX_HISTORY = 12;

export class Tutor {
  private readonly ai: Anthropic | null;
  private readonly histories = new Map<number, ChatTurn[]>();

  constructor(
    apiKey: string | undefined,
    private readonly model: string,
  ) {
    this.ai = createClaudeClient(apiKey);
  }

  get enabled() {
    return this.ai !== null;
  }

  reset(chatId: number) {
    this.histories.delete(chatId);
  }

  async ask(chatId: number, question: string): Promise<string> {
    if (!this.ai) {
      return (
        "The AI tutor isn't set up yet: ANTHROPIC_API_KEY is missing on the server running this bot. " +
        "You can still use /courses and /quiz."
      );
    }

    const history = this.histories.get(chatId) ?? [];
    const reply = await askClaude(this.ai, {
      model: this.model,
      system: SYSTEM_PROMPT,
      messages: [...history, { role: "user", content: question }],
    });
    // Leave a declined question out of the history, or it could get later ones declined too.
    if (reply.refused) return REFUSAL_TEXT;
    // The API rejects empty messages, so don't remember an empty answer either.
    if (!reply.text) return "Sorry, I couldn't come up with an answer. Try rephrasing the question.";

    const answer = reply.text;
    history.push({ role: "user", content: question }, { role: "assistant", content: answer });
    this.histories.set(chatId, history.slice(-MAX_HISTORY));
    return answer;
  }
}
