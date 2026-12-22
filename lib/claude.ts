// Claude client shared by the web server (server.ts) and the Telegram bot (bot/tutor.ts).
import Anthropic from "@anthropic-ai/sdk";

export const DEFAULT_CLAUDE_MODEL = "claude-sonnet-5-6";

export interface ClaudeTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ClaudeRequest {
  system?: string;
  messages: ClaudeTurn[];
}

export interface ClaudeReply {
  text: string;
  /** False when Claude declined or returned no text. `text` is then a message for the user. */
  answered: boolean;
}

const REFUSAL_TEXT =
  "I can't help with that request because it was declined by the AI's safety checks. " +
  "Try rephrasing it, for example by asking how to detect or defend against the issue.";
const EMPTY_TEXT = "Sorry, I couldn't come up with an answer. Try rephrasing the question.";

export class ClaudeClient {
  private readonly client: Anthropic;

  constructor(
    apiKey: string,
    private readonly model: string = DEFAULT_CLAUDE_MODEL,
  ) {
    this.client = new Anthropic({ apiKey });
  }

  async ask({ system, messages }: ClaudeRequest): Promise<ClaudeReply> {
    const response = await this.client.beta.messages.create({
      model: this.model,
      // Claude's thinking also counts towards this limit, so leave room for it.
      max_tokens: 16000,
      output_config: { effort: "medium" },
      // Security questions can trip the safety checks by mistake. This lets the API retry
      // some declined requests on another Claude model.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      ...(system ? { system } : {}),
      messages,
    });

    // A declined request is a normal response, and any text in it is incomplete.
    if (response.stop_reason === "refusal") {
      console.warn(`Claude declined a request (category: ${response.stop_details?.category ?? "none"}).`);
      return { text: REFUSAL_TEXT, answered: false };
    }

    const text = response.content
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("")
      .trim();
    return text ? { text, answered: true } : { text: EMPTY_TEXT, answered: false };
  }
}

/** Returns null when there is no API key, so callers can switch their AI features off. */
export function createClaudeClient(apiKey: string | undefined, model?: string): ClaudeClient | null {
  const key = apiKey?.trim();
  return key ? new ClaudeClient(key, model?.trim() || DEFAULT_CLAUDE_MODEL) : null;
}
