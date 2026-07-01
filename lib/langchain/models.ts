import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import { ChatOpenAI } from "@langchain/openai";

/**
 * Resolves the chat model to use for property-condition analysis from
 * environment configuration. Callers (e.g. propertyConditionChain.ts) depend
 * only on the BaseChatModel interface, never on a specific provider package,
 * so adding a second provider is a case here plus one adapter import — not a
 * rewrite of the analysis chain (research.md §2).
 */
export function getConditionModel(): BaseChatModel {
  const provider = process.env.MODEL_PROVIDER ?? "openai";

  switch (provider) {
    case "openai":
      return new ChatOpenAI({
        model: process.env.MODEL_NAME ?? "gpt-4o-mini",
        temperature: 0,
      }) as unknown as BaseChatModel;
    default:
      throw new Error(`Unsupported MODEL_PROVIDER: "${provider}"`);
  }
}
