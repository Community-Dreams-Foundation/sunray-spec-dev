import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dbDir = mkdtempSync(path.join(tmpdir(), "pcs-test-"));
process.env.DATABASE_PATH = path.join(dbDir, "test.db");

const { db } = await import("../../lib/db/client");
const { migrate } = await import("drizzle-orm/better-sqlite3/migrator");
const repo = await import("../../lib/db/repository");
const { GET } = await import("../../app/api/searches/[searchId]/route");

let searchId: string;
let missingId = "00000000-0000-0000-0000-000000000000";

beforeAll(() => {
  migrate(db, { migrationsFolder: "./lib/db/migrations" });
  const prompt = repo.createPromptTemplate(db, { name: "p", content: "score it" });
  const search = repo.createSearch(db, { location: "Miami, FL", filters: {} });
  searchId = search.id;

  const [worst, best, unscored] = repo.createPropertyListings(db, search.id, [
    { realtorPropertyId: "worst" },
    { realtorPropertyId: "best" },
    { realtorPropertyId: "unscored" },
  ]);
  for (const p of [worst, best, unscored]) {
    repo.createConditionAssessment(db, p!.id, prompt.id);
  }
  repo.completeConditionAssessment(db, worst!.id, { score: 90, rationale: "bad roof" });
  repo.completeConditionAssessment(db, best!.id, { score: 10, rationale: "great shape" });
  repo.markConditionAssessmentUnscored(db, unscored!.id, "no data");
});

function getRequest(id: string) {
  return GET(new Request(`http://localhost/api/searches/${id}`), {
    params: Promise.resolve({ searchId: id }),
  });
}

describe("GET /api/searches/[searchId]", () => {
  it("returns properties worst-condition first, unscored last", async () => {
    const response = await getRequest(searchId);
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.properties.map((p: { realtorPropertyId: string }) => p.realtorPropertyId)).toEqual([
      "worst",
      "best",
      "unscored",
    ]);
  });

  it("returns 404 for a search that doesn't exist", async () => {
    const response = await getRequest(missingId);
    expect(response.status).toBe(404);
  });
});
