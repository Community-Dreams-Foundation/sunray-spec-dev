import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dbDir = mkdtempSync(path.join(tmpdir(), "pcs-test-"));
process.env.DATABASE_PATH = path.join(dbDir, "test.db");

const { db } = await import("../../lib/db/client");
const { migrate } = await import("drizzle-orm/better-sqlite3/migrator");
const repo = await import("../../lib/db/repository");
const { GET } = await import("../../app/api/searches/route");

beforeAll(() => {
  migrate(db, { migrationsFolder: "./lib/db/migrations" });
});

describe("GET /api/searches", () => {
  it("lists every search regardless of who created it, most recent first", async () => {
    const s1 = repo.createSearch(db, { location: "A", filters: {} });
    const s2 = repo.createSearch(db, { location: "B", filters: {} });

    const response = await GET();
    expect(response.status).toBe(200);
    const body = await response.json();
    const ids = body.map((s: { id: string }) => s.id);
    expect(ids.indexOf(s2.id)).toBeLessThan(ids.indexOf(s1.id));
  });
});
