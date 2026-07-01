import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dbDir = mkdtempSync(path.join(tmpdir(), "pcs-test-"));
process.env.DATABASE_PATH = path.join(dbDir, "test.db");

const { db } = await import("../../lib/db/client");
const { migrate } = await import("drizzle-orm/better-sqlite3/migrator");
const repo = await import("../../lib/db/repository");
const { GET } = await import(
  "../../app/api/searches/[searchId]/properties/[propertyId]/route"
);

let searchId: string;
let scoredId: string;
let unscoredId: string;

beforeAll(() => {
  migrate(db, { migrationsFolder: "./lib/db/migrations" });
  const prompt = repo.createPromptTemplate(db, { name: "p", content: "score it" });
  const search = repo.createSearch(db, { location: "Denver, CO", filters: {} });
  searchId = search.id;

  const [scored, unscored] = repo.createPropertyListings(db, search.id, [
    { realtorPropertyId: "scored-1", description: "storm damage" },
    { realtorPropertyId: "unscored-1", description: null },
  ]);
  scoredId = scored!.id;
  unscoredId = unscored!.id;

  repo.createConditionAssessment(db, scoredId, prompt.id);
  repo.createConditionAssessment(db, unscoredId, prompt.id);
  repo.completeConditionAssessment(db, scoredId, { score: 60, rationale: "storm damage" });
  repo.markConditionAssessmentUnscored(db, unscoredId, "no photos or description available");
});

function getRequest(propertyId: string) {
  return GET(new Request("http://localhost/x"), {
    params: Promise.resolve({ searchId, propertyId }),
  });
}

describe("GET /api/searches/[searchId]/properties/[propertyId]", () => {
  it("returns a scored property with its rationale", async () => {
    const response = await getRequest(scoredId);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.assessment.status).toBe("scored");
    expect(body.assessment.score).toBe(60);
    expect(body.assessment.rationale).toBe("storm damage");
  });

  it("returns an unscored property with its reason", async () => {
    const response = await getRequest(unscoredId);
    const body = await response.json();
    expect(body.assessment.status).toBe("unscored");
    expect(body.assessment.unscoredReason).toBe("no photos or description available");
  });

  it("returns 404 for a property that doesn't belong to the search", async () => {
    const response = await getRequest("00000000-0000-0000-0000-000000000000");
    expect(response.status).toBe(404);
  });
});
