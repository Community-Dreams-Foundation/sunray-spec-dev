import { describe, it, expect } from "vitest";
import { normalizeListing, buildQuery } from "../../lib/realtor/client.server";

describe("normalizeListing", () => {
  it("maps a GraphQL result item to the flat Listing shape", () => {
    const item = {
      property_id: "123",
      listing_id: "456",
      list_price: 450000,
      status: "for_sale",
      permalink: "123-Main-St_Boston_MA",
      list_date: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      primary_photo: { href: "https://example.com/photo1.jpg" },
      description: {
        beds: 3,
        baths: 2,
        sqft: 1500,
        lot_sqft: 5000,
        type: "single_family",
        year_built: 1990,
        text: "Needs some TLC.",
      },
      tags: ["fixer-upper"],
      location: {
        address: {
          line: "123 Main St",
          city: "Boston",
          state_code: "MA",
          postal_code: "02108",
        },
      },
      flags: { is_new_listing: true, is_foreclosure: false },
      photos: [],
    };

    const listing = normalizeListing(item);

    expect(listing.property_id).toBe("123");
    expect(listing.price).toBe(450000);
    expect(listing.photo).toBe("https://example.com/photo1.jpg");
    expect(listing.beds).toBe(3);
    expect(listing.city).toBe("Boston");
    expect(listing.remarks).toBe("Needs some TLC.");
    expect(listing.url).toContain("123-Main-St_Boston_MA");
    expect(listing.days_on_market).toBeGreaterThanOrEqual(2);
  });

  it("falls back to the first extra photo and sold_price when list_price is absent", () => {
    const item = {
      property_id: "789",
      listing_id: "999",
      status: "sold",
      description: { sold_price: 300000 },
      location: { address: {} },
      photos: [{ href: "https://example.com/photo2.jpg" }],
    };

    const listing = normalizeListing(item);

    expect(listing.price).toBe(300000);
    expect(listing.photo).toBe("https://example.com/photo2.jpg");
  });

  it("treats missing photos and description text as null, not a thrown error", () => {
    const listing = normalizeListing({
      property_id: "000",
      listing_id: "111",
      status: "for_sale",
      location: { address: {} },
    });
    expect(listing.photo).toBeNull();
    expect(listing.remarks).toBeNull();
  });
});

describe("buildQuery", () => {
  it("maps RawFilters into the Realtor GraphQL query-variable shape", () => {
    const query = buildQuery({
      location: "Austin, TX",
      min_price: 100000,
      max_price: 200000,
      property_types: ["house"],
    });
    expect(query.search_location).toEqual({ location: "Austin, TX" });
    expect(query.list_price).toEqual({ min: 100000, max: 200000 });
    expect(query.type).toEqual(["single_family"]);
  });
});
