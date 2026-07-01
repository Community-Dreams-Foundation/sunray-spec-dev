import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import * as repo from "@/lib/db/repository";
import { searchFiltersSchema, toRawFilters } from "@/lib/validation/searchFilters";
import { searchListings, fetchPropertyPhotos } from "@/lib/realtor/client.server";
import { getConditionModel } from "@/lib/langchain/models";
import { loadActivePromptTemplate } from "@/lib/langchain/prompts";
import { runSearchQueue } from "@/lib/queue/propertyQueue";
import { emitProgress } from "@/lib/queue/progressBus";
import type { Listing } from "@/lib/realtor/types";

function toPropertyListingInput(listing: Listing, photoUrls: string[]) {
  return {
    realtorPropertyId: listing.property_id,
    realtorListingId: listing.listing_id,
    addressLine: listing.address_line,
    city: listing.city,
    state: listing.state,
    postalCode: listing.postal_code,
    price: listing.price,
    beds: listing.beds,
    baths: listing.baths,
    sqft: listing.sqft,
    lotSqft: listing.lot_sqft,
    yearBuilt: listing.year_built,
    propertyType: listing.property_type,
    primaryPhotoUrl: listing.photo,
    photoUrls: photoUrls.length > 0 ? photoUrls : listing.photo ? [listing.photo] : [],
    description: listing.remarks,
    listUrl: listing.url,
  };
}

// POST creates a search (FR-001/FR-002). GET lists every past search — search
// history is a single shared list, not scoped to any user/session (FR-013/FR-014).
export async function GET() {
  return NextResponse.json(repo.listSearches(db));
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = searchFiltersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const search = repo.createSearch(db, {
    location: parsed.data.location,
    filters: parsed.data,
  });

  try {
    const rawFilters = toRawFilters(parsed.data);
    const { listings } = await searchListings(rawFilters);

    const photosByListing = await Promise.all(
      listings.map((listing) =>
        fetchPropertyPhotos(listing.property_id).catch(() => [] as string[]),
      ),
    );

    repo.createPropertyListings(
      db,
      search.id,
      listings.map((listing, index) =>
        toPropertyListingInput(listing, photosByListing[index] ?? []),
      ),
    );

    repo.updateSearchStatus(
      db,
      search.id,
      listings.length === 0 ? "complete" : "in_progress",
      { totalProperties: listings.length },
    );

    if (listings.length > 0) {
      const { id: promptTemplateId, content } = loadActivePromptTemplate(db);
      const model = getConditionModel();
      // Fire-and-forget: the response returns immediately; results stream to
      // the client via SSE as the queue completes each property (FR-005).
      void runSearchQueue(db, model, search.id, promptTemplateId, content, {
        onProgress: (event) => emitProgress(search.id, event),
      }).catch((error) => {
        console.error(`Queue run failed for search ${search.id}:`, error);
      });
    }

    return NextResponse.json({ searchId: search.id }, { status: 201 });
  } catch (error) {
    repo.updateSearchStatus(db, search.id, "failed", {
      failureReason: error instanceof Error ? error.message : "Realtor lookup failed",
    });
    return NextResponse.json({ searchId: search.id }, { status: 201 });
  }
}
