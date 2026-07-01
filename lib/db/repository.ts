import { randomUUID } from "node:crypto";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import type { DbHandle } from "./client";
import {
  searches,
  propertyListings,
  conditionAssessments,
  promptTemplates,
} from "./schema";

export type SearchFilters = Record<string, unknown>;

// A single-row INSERT ... RETURNING always yields exactly one row; this just
// turns drizzle's `T | undefined` return type into `T`, documenting that
// invariant instead of leaking optionality to every call site.
function insertedRow<T>(row: T | undefined, what: string): T {
  if (!row) throw new Error(`Expected ${what} insert to return a row`);
  return row;
}

export interface NewPropertyListingInput {
  realtorPropertyId: string;
  realtorListingId?: string | null;
  addressLine?: string | null;
  city?: string | null;
  state?: string | null;
  postalCode?: string | null;
  price?: number | null;
  beds?: number | null;
  baths?: number | null;
  sqft?: number | null;
  lotSqft?: number | null;
  yearBuilt?: number | null;
  propertyType?: string | null;
  primaryPhotoUrl?: string | null;
  photoUrls?: string[];
  description?: string | null;
  listUrl?: string | null;
}

// ---- Searches ----

export function createSearch(
  db: DbHandle,
  input: { location: string; filters: SearchFilters },
) {
  const row = db
    .insert(searches)
    .values({
      id: randomUUID(),
      location: input.location,
      filters: input.filters,
      status: "queued",
    })
    .returning()
    .get();
  return insertedRow(row, "search");
}

export function listSearches(db: DbHandle) {
  // `createdAt` only has second resolution, so ties are broken by insertion
  // order via the implicit SQLite rowid rather than the timestamp alone.
  return db
    .select()
    .from(searches)
    .orderBy(desc(searches.createdAt), sql`rowid desc`)
    .all();
}

export function getSearch(db: DbHandle, searchId: string) {
  return db.select().from(searches).where(eq(searches.id, searchId)).get();
}

export function updateSearchStatus(
  db: DbHandle,
  searchId: string,
  status: "queued" | "in_progress" | "complete" | "failed",
  extra?: { failureReason?: string; totalProperties?: number },
) {
  db.update(searches)
    .set({ status, ...extra })
    .where(eq(searches.id, searchId))
    .run();
}

export function incrementSearchCompletedCount(db: DbHandle, searchId: string) {
  const current = getSearch(db, searchId);
  if (!current) return;
  const completedCount = current.completedCount + 1;
  db.update(searches)
    .set({
      completedCount,
      status: completedCount >= current.totalProperties ? "complete" : "in_progress",
    })
    .where(eq(searches.id, searchId))
    .run();
}

// ---- Property listings ----

export function createPropertyListings(
  db: DbHandle,
  searchId: string,
  listings: NewPropertyListingInput[],
) {
  if (listings.length === 0) return [];
  const rows = listings.map((listing) => ({
    id: randomUUID(),
    searchId,
    photoUrls: listing.photoUrls ?? [],
    ...listing,
  }));
  return db.insert(propertyListings).values(rows).returning().all();
}

export function getPropertyListing(db: DbHandle, propertyId: string) {
  return db
    .select()
    .from(propertyListings)
    .where(eq(propertyListings.id, propertyId))
    .get();
}

export function listPropertyListingsForSearch(db: DbHandle, searchId: string) {
  return db
    .select()
    .from(propertyListings)
    .where(eq(propertyListings.searchId, searchId))
    .all();
}

// ---- Condition assessments ----

export function createConditionAssessment(
  db: DbHandle,
  propertyListingId: string,
  promptTemplateId: string,
) {
  const row = db
    .insert(conditionAssessments)
    .values({
      id: randomUUID(),
      propertyListingId,
      promptTemplateId,
      status: "queued",
    })
    .returning()
    .get();
  return insertedRow(row, "condition assessment");
}

export function startConditionAssessment(db: DbHandle, propertyListingId: string) {
  db.update(conditionAssessments)
    .set({ status: "processing", startedAt: new Date().toISOString() })
    .where(eq(conditionAssessments.propertyListingId, propertyListingId))
    .run();
}

export function completeConditionAssessment(
  db: DbHandle,
  propertyListingId: string,
  result: { score: number; rationale: string; modelIdentifier?: string },
) {
  db.update(conditionAssessments)
    .set({
      status: "scored",
      score: result.score,
      rationale: result.rationale,
      modelIdentifier: result.modelIdentifier,
      completedAt: new Date().toISOString(),
    })
    .where(eq(conditionAssessments.propertyListingId, propertyListingId))
    .run();
}

export function markConditionAssessmentUnscored(
  db: DbHandle,
  propertyListingId: string,
  reason: string,
) {
  db.update(conditionAssessments)
    .set({
      status: "unscored",
      unscoredReason: reason,
      completedAt: new Date().toISOString(),
    })
    .where(eq(conditionAssessments.propertyListingId, propertyListingId))
    .run();
}

export function markConditionAssessmentFailed(
  db: DbHandle,
  propertyListingId: string,
  reason: string,
) {
  db.update(conditionAssessments)
    .set({
      status: "failed",
      unscoredReason: reason,
      completedAt: new Date().toISOString(),
    })
    .where(eq(conditionAssessments.propertyListingId, propertyListingId))
    .run();
}

// ---- Composite reads ----

export interface PropertyWithAssessment {
  id: string;
  realtorPropertyId: string;
  addressLine: string | null;
  city: string | null;
  state: string | null;
  postalCode: string | null;
  price: number | null;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  lotSqft: number | null;
  yearBuilt: number | null;
  primaryPhotoUrl: string | null;
  photoUrls: string[];
  description: string | null;
  listUrl: string | null;
  assessment: {
    status: string;
    score: number | null;
    rationale: string | null;
    unscoredReason: string | null;
  };
}

function toPropertyWithAssessment(
  listing: typeof propertyListings.$inferSelect,
  assessment: typeof conditionAssessments.$inferSelect | undefined,
): PropertyWithAssessment {
  return {
    id: listing.id,
    realtorPropertyId: listing.realtorPropertyId,
    addressLine: listing.addressLine,
    city: listing.city,
    state: listing.state,
    postalCode: listing.postalCode,
    price: listing.price,
    beds: listing.beds,
    baths: listing.baths,
    sqft: listing.sqft,
    lotSqft: listing.lotSqft,
    yearBuilt: listing.yearBuilt,
    primaryPhotoUrl: listing.primaryPhotoUrl,
    photoUrls: (listing.photoUrls as string[]) ?? [],
    description: listing.description,
    listUrl: listing.listUrl,
    assessment: {
      status: assessment?.status ?? "queued",
      score: assessment?.score ?? null,
      rationale: assessment?.rationale ?? null,
      unscoredReason: assessment?.unscoredReason ?? null,
    },
  };
}

export function getSearchWithResults(db: DbHandle, searchId: string) {
  const search = getSearch(db, searchId);
  if (!search) return null;

  const rows = db
    .select({ listing: propertyListings, assessment: conditionAssessments })
    .from(propertyListings)
    .leftJoin(
      conditionAssessments,
      eq(conditionAssessments.propertyListingId, propertyListings.id),
    )
    .where(eq(propertyListings.searchId, searchId))
    .all();

  const properties = rows
    .map((row) => toPropertyWithAssessment(row.listing, row.assessment ?? undefined))
    .sort((a, b) => {
      const aScored = a.assessment.status === "scored";
      const bScored = b.assessment.status === "scored";
      if (aScored && bScored) return (b.assessment.score ?? 0) - (a.assessment.score ?? 0);
      if (aScored) return -1;
      if (bScored) return 1;
      return 0;
    });

  return { ...search, properties };
}

export function getPropertyWithAssessment(
  db: DbHandle,
  searchId: string,
  propertyId: string,
) {
  const row = db
    .select({ listing: propertyListings, assessment: conditionAssessments })
    .from(propertyListings)
    .leftJoin(
      conditionAssessments,
      eq(conditionAssessments.propertyListingId, propertyListings.id),
    )
    .where(and(eq(propertyListings.searchId, searchId), eq(propertyListings.id, propertyId)))
    .get();

  if (!row) return null;
  return toPropertyWithAssessment(row.listing, row.assessment ?? undefined);
}

// ---- Prompt templates ----

export function createPromptTemplate(
  db: DbHandle,
  input: { name: string; content: string },
) {
  const hasActive = db
    .select()
    .from(promptTemplates)
    .where(eq(promptTemplates.isActive, true))
    .get();

  const row = db
    .insert(promptTemplates)
    .values({
      id: randomUUID(),
      name: input.name,
      content: input.content,
      isActive: !hasActive,
    })
    .returning()
    .get();
  return insertedRow(row, "prompt template");
}

export function listPromptTemplates(db: DbHandle) {
  return db.select().from(promptTemplates).all();
}

export function getActivePromptTemplate(db: DbHandle) {
  return db
    .select()
    .from(promptTemplates)
    .where(eq(promptTemplates.isActive, true))
    .get();
}

export function activatePromptTemplate(db: DbHandle, promptTemplateId: string) {
  db.update(promptTemplates)
    .set({ isActive: false })
    .where(ne(promptTemplates.id, promptTemplateId))
    .run();
  db.update(promptTemplates)
    .set({ isActive: true, updatedAt: new Date().toISOString() })
    .where(eq(promptTemplates.id, promptTemplateId))
    .run();
}

export function updatePromptTemplateContent(
  db: DbHandle,
  promptTemplateId: string,
  content: string,
) {
  const row = db
    .update(promptTemplates)
    .set({ content, updatedAt: new Date().toISOString() })
    .where(eq(promptTemplates.id, promptTemplateId))
    .returning()
    .get();
  return insertedRow(row, "updated prompt template");
}
