// Shared Claude setup for the web app (server.ts) and the Telegram bot (bot/tutor.ts).
import Anthropic from "@anthropic-ai/sdk";

export const DEFAULT_CLAUDE_MODEL = "claude-opus-5-6";

export const REFUSAL_TEXT =
  "An automated safety check stopped this answer. Try rephrasing it, or clear the conversation and start again.";

/** Returns null when no API key is set, so callers can fall back to their offline behaviour. */
export function createClaudeClient(apiKey: string | undefined): Anthropic | null {
  const key = apiKey?.trim();
  return key ? new Anthropic({ apiKey: key }) : null;
}

export interface ClaudeRequest {
  model: string;
  messages: Anthropic.Beta.BetaMessageParam[];
  system?: string;
}

export interface ClaudeReply {
  text: string;
  /** True when a safety check declined the request. Any partial text is dropped. */
  refused: boolean;
}

export async function askClaude(client: Anthropic, { model, messages, system }: ClaudeRequest): Promise<ClaudeReply> {
  const response = await client.beta.messages.create({
    model,
    // Thinking counts toward this limit, so leave room beyond the visible answer.
    max_tokens: 16000,
    output_config: { effort: "medium" },
    // Security questions can trip the safety checks. "default" retries a declined
    // request on the model Anthropic recommends for that kind of refusal.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    messages,
    ...(system ? { system } : {}),
  });

  if (response.stop_reason === "refusal") {
    const category = response.stop_details?.type === "refusal" ? response.stop_details.category : null;
    console.warn(`Claude declined a request (category: ${category ?? "none"}).`);
    return { text: "", refused: true };
  }

  const text = response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("")
    .trim();
  return { text, refused: false };
}
