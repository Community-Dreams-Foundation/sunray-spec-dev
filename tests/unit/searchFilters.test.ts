import { describe, it, expect } from "vitest";
import { searchFiltersSchema } from "../../lib/validation/searchFilters";

describe("searchFiltersSchema", () => {
  it("accepts a location-only search", () => {
    const result = searchFiltersSchema.safeParse({ location: "Denver, CO" });
    expect(result.success).toBe(true);
  });

  it("rejects a missing or empty location", () => {
    expect(searchFiltersSchema.safeParse({}).success).toBe(false);
    expect(searchFiltersSchema.safeParse({ location: "" }).success).toBe(false);
  });

  it("accepts the full set of optional filters", () => {
    const result = searchFiltersSchema.safeParse({
      location: "Denver, CO",
      status: "for_sale",
      minPrice: 100000,
      maxPrice: 300000,
      minBeds: 2,
      maxBeds: 4,
      minBaths: 1,
      minSqft: 800,
      maxSqft: 2500,
      minLotSqft: 1000,
      maxLotSqft: 10000,
      minYearBuilt: 1950,
      maxYearBuilt: 2020,
      minGarage: 1,
      propertyTypes: ["house", "condo"],
      sort: "price_asc",
    });
    expect(result.success).toBe(true);
  });

  it("rejects an unknown status or sort value", () => {
    expect(
      searchFiltersSchema.safeParse({ location: "X", status: "bogus" }).success,
    ).toBe(false);
    expect(
      searchFiltersSchema.safeParse({ location: "X", sort: "bogus" }).success,
    ).toBe(false);
  });
});
