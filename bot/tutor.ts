// AI tutor for the Telegram bot, using the same Gemini setup as server.ts.
import { GoogleGenAI } from "@google/genai";

export interface ChatTurn {
  role: "user" | "model";
  text: string;
}

const SYSTEM_PROMPT =
  "You are the CyberAI Academy security tutor, answering in a Telegram chat. " +
  "Explain cyber security, networking, Linux, cloud and AI topics clearly, with practical tips. " +
  "Keep answers short enough to read on a phone. Use plain text, not Markdown tables. " +
  "Only explain offensive techniques at a conceptual, defensive level. " +
  "Reply in the language the user writes in (for example English, Malayalam or Arabic).";

// Turns kept per chat (user + model messages), so the tutor remembers recent context.
const MAX_HISTORY = 12;

export class Tutor {
  private readonly ai: GoogleGenAI | null;
  private readonly histories = new Map<number, ChatTurn[]>();

  constructor(
    apiKey: string | undefined,
    private readonly model: string,
  ) {
    this.ai = apiKey ? new GoogleGenAI({ apiKey }) : null;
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
        "The AI tutor isn't set up yet: GEMINI_API_KEY is missing on the server running this bot. " +
        "You can still use /courses and /quiz."
      );
    }

    const history = this.histories.get(chatId) ?? [];
    const contents = [...history, { role: "user" as const, text: question }].map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    }));

    const response = await this.ai.models.generateContent({
      model: this.model,
      contents,
      config: { systemInstruction: SYSTEM_PROMPT },
    });
    const answer = response.text?.trim() || "Sorry, I couldn't come up with an answer. Try rephrasing the question.";

    history.push({ role: "user", text: question }, { role: "model", text: answer });
    this.histories.set(chatId, history.slice(-MAX_HISTORY));
    return answer;
  }
}
