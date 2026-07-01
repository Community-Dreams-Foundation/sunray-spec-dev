import { describe, it, expect, vi } from "vitest";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import {
  hasAnalyzableContent,
  analyzeProperty,
  conditionResultSchema,
} from "../../lib/langchain/propertyConditionChain";

function fakeModel(response: unknown): BaseChatModel {
  const invoke = vi.fn().mockResolvedValue(response);
  return {
    withStructuredOutput: () => ({ invoke }),
  } as unknown as BaseChatModel;
}

describe("hasAnalyzableContent", () => {
  it("is true with a description, true with photos, false with neither", () => {
    expect(hasAnalyzableContent({ description: "needs work", photoUrls: [] })).toBe(true);
    expect(hasAnalyzableContent({ description: null, photoUrls: ["a.jpg"] })).toBe(true);
    expect(hasAnalyzableContent({ description: "  ", photoUrls: [] })).toBe(false);
    expect(hasAnalyzableContent({ description: null, photoUrls: [] })).toBe(false);
  });
});

describe("analyzeProperty", () => {
  it("short-circuits to unscored without calling the model when there is no content", async () => {
    const model = fakeModel({});
    const result = await analyzeProperty(model, "prompt", {
      description: null,
      photoUrls: [],
    });
    expect(result).toEqual({
      unscored: true,
      reason: "no photos or description available",
    });
  });

  it("returns a validated scored result from the model", async () => {
    const model = fakeModel({ unscored: false, score: 82, rationale: "roof damage" });
    const result = await analyzeProperty(model, "prompt", {
      description: "as-is, needs a new roof",
      photoUrls: ["photo.jpg"],
    });
    expect(result).toEqual({ unscored: false, score: 82, rationale: "roof damage" });
  });

  it("throws if the model's structured output doesn't match the schema", async () => {
    const model = fakeModel({ unscored: false, score: 150, rationale: "bad score" });
    await expect(
      analyzeProperty(model, "prompt", { description: "x", photoUrls: [] }),
    ).rejects.toThrow();
  });
});

describe("conditionResultSchema", () => {
  it("accepts either a scored or an unscored shape", () => {
    expect(
      conditionResultSchema.safeParse({ unscored: false, score: 0, rationale: "fine" })
        .success,
    ).toBe(true);
    expect(
      conditionResultSchema.safeParse({ unscored: true, reason: "no data" }).success,
    ).toBe(true);
  });
});
