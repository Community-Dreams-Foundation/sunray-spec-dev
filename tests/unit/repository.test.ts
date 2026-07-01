import { describe, it, expect, beforeEach } from "vitest";
import { createDb, type DbHandle } from "../../lib/db/client";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as repo from "../../lib/db/repository";

let db: DbHandle;

beforeEach(() => {
  db = createDb(":memory:");
  migrate(db, { migrationsFolder: "./lib/db/migrations" });
});

describe("prompt templates", () => {
  it("seeding the first template makes it active, and activating another deactivates it", () => {
    const a = repo.createPromptTemplate(db, { name: "A", content: "prompt a" });
    expect(a.isActive).toBe(true);

    const b = repo.createPromptTemplate(db, { name: "B", content: "prompt b" });
    expect(b.isActive).toBe(false);

    repo.activatePromptTemplate(db, b.id);

    expect(repo.getActivePromptTemplate(db)?.id).toBe(b.id);
    expect(repo.listPromptTemplates(db).find((t) => t.id === a.id)?.isActive).toBe(
      false,
    );
  });
});

describe("search + property listing + condition assessment", () => {
  it("stores properties and ranks results worst-condition (highest score) first, unscored last", () => {
    const prompt = repo.createPromptTemplate(db, { name: "Default", content: "x" });

    const search = repo.createSearch(db, {
      location: "Boston, MA",
      filters: { location: "Boston, MA" },
    });

    const created = repo.createPropertyListings(db, search.id, [
      { realtorPropertyId: "p1", description: "great condition" },
      { realtorPropertyId: "p2", description: "needs work" },
      { realtorPropertyId: "p3", description: null },
    ]);
    expect(created).toHaveLength(3);
    const [p1, p2, p3] = created as [
      (typeof created)[number],
      (typeof created)[number],
      (typeof created)[number],
    ];

    repo.createConditionAssessment(db, p1.id, prompt.id);
    repo.createConditionAssessment(db, p2.id, prompt.id);
    repo.createConditionAssessment(db, p3.id, prompt.id);

    repo.completeConditionAssessment(db, p1.id, { score: 20, rationale: "minor wear" });
    repo.completeConditionAssessment(db, p2.id, { score: 85, rationale: "roof damage" });
    repo.markConditionAssessmentUnscored(db, p3.id, "no photos or description available");

    const result = repo.getSearchWithResults(db, search.id);
    expect(result?.properties.map((p) => p.realtorPropertyId)).toEqual([
      "p2",
      "p1",
      "p3",
    ]);
    expect(result?.properties[0]?.assessment.status).toBe("scored");
    expect(result?.properties[2]?.assessment.status).toBe("unscored");
  });

  it("lists searches most-recent first", () => {
    const s1 = repo.createSearch(db, { location: "A", filters: { location: "A" } });
    const s2 = repo.createSearch(db, { location: "B", filters: { location: "B" } });
    const listed = repo.listSearches(db);
    expect(listed.map((s) => s.id)).toEqual([s2.id, s1.id]);
  });
});
