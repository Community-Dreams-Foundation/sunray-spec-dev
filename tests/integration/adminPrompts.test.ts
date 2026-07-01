import { describe, it, expect, beforeAll } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dbDir = mkdtempSync(path.join(tmpdir(), "pcs-test-"));
process.env.DATABASE_PATH = path.join(dbDir, "test.db");

const { db } = await import("../../lib/db/client");
const { migrate } = await import("drizzle-orm/better-sqlite3/migrator");
const repo = await import("../../lib/db/repository");
const { GET } = await import("../../app/api/admin/prompts/route");
const { PUT } = await import("../../app/api/admin/prompts/[promptId]/route");

let promptA: { id: string };
let promptB: { id: string };

beforeAll(() => {
  migrate(db, { migrationsFolder: "./lib/db/migrations" });
  promptA = repo.createPromptTemplate(db, { name: "A", content: "prompt a" });
  promptB = repo.createPromptTemplate(db, { name: "B", content: "prompt b" });
});

function putRequest(promptId: string, body: unknown) {
  return PUT(
    new Request(`http://localhost/api/admin/prompts/${promptId}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
    { params: Promise.resolve({ promptId }) },
  );
}

describe("GET /api/admin/prompts", () => {
  it("lists templates and marks which one is active", async () => {
    const response = await GET();
    const body = await response.json();
    expect(body.find((t: { id: string }) => t.id === promptA.id).isActive).toBe(true);
    expect(body.find((t: { id: string }) => t.id === promptB.id).isActive).toBe(false);
  });
});

describe("PUT /api/admin/prompts/[promptId]", () => {
  it("updates content without changing which template is active", async () => {
    await putRequest(promptB.id, { content: "prompt b, revised" });
    const updated = repo.listPromptTemplates(db).find((t) => t.id === promptB.id);
    expect(updated?.content).toBe("prompt b, revised");
    expect(updated?.isActive).toBe(false);
    expect(repo.getActivePromptTemplate(db)?.id).toBe(promptA.id);
  });

  it("activating one template deactivates every other one (FR-016)", async () => {
    await putRequest(promptB.id, { isActive: true });
    expect(repo.getActivePromptTemplate(db)?.id).toBe(promptB.id);
    const a = repo.listPromptTemplates(db).find((t) => t.id === promptA.id);
    expect(a?.isActive).toBe(false);
  });

  it("returns 404 for an unknown prompt id", async () => {
    const response = await putRequest("00000000-0000-0000-0000-000000000000", {
      content: "x",
    });
    expect(response.status).toBe(404);
  });
});
