import { describe, it, expect, vi, beforeAll } from "vitest";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const dbDir = mkdtempSync(path.join(tmpdir(), "pcs-test-"));
process.env.DATABASE_PATH = path.join(dbDir, "test.db");

vi.mock("../../lib/realtor/client.server", () => ({
  searchListings: vi.fn(),
  fetchPropertyPhotos: vi.fn().mockResolvedValue([]),
}));

vi.mock("../../lib/langchain/models", () => ({
  getConditionModel: vi.fn().mockReturnValue({}),
}));

vi.mock("../../lib/queue/propertyQueue", () => ({
  runSearchQueue: vi.fn().mockResolvedValue(undefined),
}));

const { db } = await import("../../lib/db/client");
const { migrate } = await import("drizzle-orm/better-sqlite3/migrator");
const repo = await import("../../lib/db/repository");
const realtorClient = await import("../../lib/realtor/client.server");
const { POST } = await import("../../app/api/searches/route");

beforeAll(() => {
  migrate(db, { migrationsFolder: "./lib/db/migrations" });
  repo.createPromptTemplate(db, { name: "Default", content: "score it" });
});

function postRequest(body: unknown) {
  return new Request("http://localhost/api/searches", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/searches", () => {
  it("rejects a request with no location", async () => {
    const response = await POST(postRequest({}));
    expect(response.status).toBe(400);
  });

  it("creates a search and its property listings on success", async () => {
    vi.mocked(realtorClient.searchListings).mockResolvedValueOnce({
      total: 1,
      count: 1,
      offset: 0,
      limit: 42,
      listings: [
        {
          property_id: "abc",
          listing_id: "def",
          price: 200000,
          status: "for_sale",
          url: "https://example.com/abc",
          photo: "https://example.com/abc.jpg",
          beds: 3,
          baths: 2,
          sqft: 1200,
          lot_sqft: 4000,
          property_type: "single_family",
          year_built: 1980,
          address_line: "1 Main St",
          city: "Boston",
          state: "MA",
          postal_code: "02108",
          list_date: null,
          days_on_market: null,
          remarks: "fixer-upper",
          tags: [],
          is_new_listing: null,
          is_price_reduced: null,
          is_new_construction: null,
          is_pending: null,
          is_foreclosure: null,
          has_open_house: false,
          price_reduced_amount: null,
        },
      ],
    });

    const response = await POST(postRequest({ location: "Boston, MA" }));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.searchId).toBeTruthy();

    const search = repo.getSearch(db, body.searchId);
    expect(search?.location).toBe("Boston, MA");
    expect(search?.totalProperties).toBe(1);

    const listings = repo.listPropertyListingsForSearch(db, body.searchId);
    expect(listings).toHaveLength(1);
    expect(listings[0]?.realtorPropertyId).toBe("abc");
  });

  it("marks the search failed (but still returns its id) when the Realtor API errors", async () => {
    vi.mocked(realtorClient.searchListings).mockRejectedValueOnce(
      new Error("Realtor.com API error 503"),
    );

    const response = await POST(postRequest({ location: "Nowhere" }));
    expect(response.status).toBe(201);
    const body = await response.json();

    const search = repo.getSearch(db, body.searchId);
    expect(search?.status).toBe("failed");
    expect(search?.failureReason).toContain("503");
  });

  it("marks the search complete immediately when zero properties match", async () => {
    vi.mocked(realtorClient.searchListings).mockResolvedValueOnce({
      total: 0,
      count: 0,
      offset: 0,
      limit: 42,
      listings: [],
    });

    const response = await POST(postRequest({ location: "Middle of nowhere" }));
    const body = await response.json();
    const search = repo.getSearch(db, body.searchId);
    expect(search?.status).toBe("complete");
    expect(search?.totalProperties).toBe(0);
  });
});
