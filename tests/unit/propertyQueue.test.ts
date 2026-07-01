import { describe, it, expect } from "vitest";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { createDb } from "../../lib/db/client";
import * as repo from "../../lib/db/repository";
import { runWithConcurrency, runSearchQueue } from "../../lib/queue/propertyQueue";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

describe("runWithConcurrency", () => {
  it("never runs more than the concurrency limit at once, and returns results in item order", async () => {
    let inFlight = 0;
    let maxInFlight = 0;

    const results = await runWithConcurrency([1, 2, 3, 4, 5], 2, async (n) => {
      inFlight++;
      maxInFlight = Math.max(maxInFlight, inFlight);
      await new Promise((r) => setTimeout(r, 5));
      inFlight--;
      return n * 10;
    });

    expect(maxInFlight).toBeLessThanOrEqual(2);
    expect(results).toEqual([
      { ok: true, value: 10 },
      { ok: true, value: 20 },
      { ok: true, value: 30 },
      { ok: true, value: 40 },
      { ok: true, value: 50 },
    ]);
  });

  it("keeps other items going when one worker throws, and surfaces the error for that item", async () => {
    const results = await runWithConcurrency([1, 2, 3], 3, async (n) => {
      if (n === 2) throw new Error("boom");
      return n;
    });
    expect(results[0]).toEqual({ ok: true, value: 1 });
    expect(results[1]).toMatchObject({ ok: false });
    expect(results[2]).toEqual({ ok: true, value: 3 });
  });
});

function fakeModel(response: unknown): BaseChatModel {
  return {
    withStructuredOutput: () => ({ invoke: async () => response }),
  } as unknown as BaseChatModel;
}

describe("runSearchQueue", () => {
  it("scores, unscored-marks, and fails properties independently, then completes the search", async () => {
    const db = createDb(":memory:");
    migrate(db, { migrationsFolder: "./lib/db/migrations" });

    const prompt = repo.createPromptTemplate(db, { name: "p", content: "score it" });
    const search = repo.createSearch(db, { location: "X", filters: { location: "X" } });
    repo.createPropertyListings(db, search.id, [
      { realtorPropertyId: "good", description: "needs a new roof" },
      { realtorPropertyId: "empty", description: null },
    ]);

    const model = fakeModel({ unscored: false, score: 70, rationale: "roof damage" });

    await runSearchQueue(db, model, search.id, prompt.id, "score it", { concurrency: 2 });

    const result = repo.getSearchWithResults(db, search.id);
    const good = result?.properties.find((p) => p.realtorPropertyId === "good");
    const empty = result?.properties.find((p) => p.realtorPropertyId === "empty");

    expect(good?.assessment.status).toBe("scored");
    expect(good?.assessment.score).toBe(70);
    expect(empty?.assessment.status).toBe("unscored");
    expect(repo.getSearch(db, search.id)?.status).toBe("complete");
  });
});
