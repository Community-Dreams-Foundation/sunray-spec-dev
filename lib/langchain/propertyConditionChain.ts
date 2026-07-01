import { z } from "zod";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { BaseMessageLike } from "@langchain/core/messages";

export const conditionResultSchema = z.union([
  z.object({
    unscored: z.literal(false),
    score: z.number().int().min(0).max(100),
    rationale: z.string().min(1),
  }),
  z.object({
    unscored: z.literal(true),
    reason: z.string().min(1),
  }),
]);

export type ConditionResult = z.infer<typeof conditionResultSchema>;

export interface PropertyForAnalysis {
  description: string | null;
  photoUrls: string[];
}

/** Mirrors the spec's unscored condition (FR-009): no usable photos and no
 * description text means there is nothing to analyze. */
export function hasAnalyzableContent(property: PropertyForAnalysis): boolean {
  return Boolean(property.description?.trim()) || property.photoUrls.length > 0;
}

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export function buildAnalysisMessages(
  promptContent: string,
  property: PropertyForAnalysis,
): BaseMessageLike[] {
  const contentParts: ContentPart[] = [
    {
      type: "text",
      text: property.description?.trim()
        ? property.description
        : "(no description provided)",
    },
  ];
  for (const url of property.photoUrls) {
    contentParts.push({ type: "image_url", image_url: { url } });
  }
  return [
    { role: "system", content: promptContent },
    { role: "user", content: contentParts },
  ] as BaseMessageLike[];
}

interface StructuredOutputModel {
  withStructuredOutput(schema: typeof conditionResultSchema): {
    invoke(messages: BaseMessageLike[]): Promise<unknown>;
  };
}

/** Scores one property's condition (spec FR-003/FR-004/FR-009). Each call is
 * independent of every other property's — safe to run concurrently. */
export async function analyzeProperty(
  model: BaseChatModel,
  promptContent: string,
  property: PropertyForAnalysis,
): Promise<ConditionResult> {
  if (!hasAnalyzableContent(property)) {
    return { unscored: true, reason: "no photos or description available" };
  }

  const structuredModel = (
    model as unknown as StructuredOutputModel
  ).withStructuredOutput(conditionResultSchema);
  const messages = buildAnalysisMessages(promptContent, property);
  const raw = await structuredModel.invoke(messages);
  return conditionResultSchema.parse(raw);
}
