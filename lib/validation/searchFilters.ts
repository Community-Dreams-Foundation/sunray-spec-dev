import { z } from "zod";
import type { RawFilters } from "../realtor/types";

export const searchFiltersSchema = z.object({
  location: z.string().trim().min(1, "Location is required"),
  status: z.enum(["for_sale", "for_rent", "sold"]).optional(),
  minPrice: z.number().nonnegative().nullish(),
  maxPrice: z.number().nonnegative().nullish(),
  minBeds: z.number().nonnegative().nullish(),
  maxBeds: z.number().nonnegative().nullish(),
  minBaths: z.number().nonnegative().nullish(),
  minSqft: z.number().nonnegative().nullish(),
  maxSqft: z.number().nonnegative().nullish(),
  minLotSqft: z.number().nonnegative().nullish(),
  maxLotSqft: z.number().nonnegative().nullish(),
  minYearBuilt: z.number().int().nullish(),
  maxYearBuilt: z.number().int().nullish(),
  minGarage: z.number().nonnegative().nullish(),
  propertyTypes: z
    .array(z.enum(["house", "condo", "townhome", "multi_family", "mobile", "land", "farm"]))
    .optional(),
  sort: z
    .enum(["relevant", "newest", "price_asc", "price_desc", "sqft_desc", "lot_desc"])
    .optional(),
});

export type SearchFiltersInput = z.infer<typeof searchFiltersSchema>;

/** Maps the wire-format filters (camelCase, as validated above) to the shape
 * the Realtor client's RawFilters expects (snake_case, min_/max_ prefixes). */
export function toRawFilters(input: SearchFiltersInput): RawFilters {
  return {
    location: input.location,
    status: input.status,
    min_price: input.minPrice ?? undefined,
    max_price: input.maxPrice ?? undefined,
    min_beds: input.minBeds ?? undefined,
    max_beds: input.maxBeds ?? undefined,
    min_baths: input.minBaths ?? undefined,
    min_sqft: input.minSqft ?? undefined,
    max_sqft: input.maxSqft ?? undefined,
    min_lot_sqft: input.minLotSqft ?? undefined,
    max_lot_sqft: input.maxLotSqft ?? undefined,
    min_year_built: input.minYearBuilt ?? undefined,
    max_year_built: input.maxYearBuilt ?? undefined,
    min_garage: input.minGarage ?? undefined,
    property_types: input.propertyTypes,
    sort: input.sort,
  };
}
