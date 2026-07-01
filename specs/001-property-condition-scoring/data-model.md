# Phase 1 Data Model: Property Condition Scoring

Four entities, all persisted in the SQLite file described in `plan.md`. Types are shown
in TypeScript/Drizzle-ish form; exact column types are finalized during implementation.

## Search

Represents one user-submitted query (spec: **Search** entity, FR-001, FR-002, FR-012).

| Field | Type | Notes |
|-------|------|-------|
| `id` | string (uuid), PK | |
| `sessionId` | string, indexed | Anonymous session that owns this search (FR-014) |
| `location` | string | Required search input (FR-001) |
| `filters` | JSON | Optional filters actually submitted: price range, property type(s), beds, baths, sqft range, lot size range, year built range, garage, listing status, sort — mirrors the Realtor API's `RawFilters` shape |
| `status` | enum: `queued` \| `in_progress` \| `complete` \| `failed` | Overall search status |
| `totalProperties` | integer | Count returned by the Realtor API for this search |
| `completedCount` | integer | Count of properties that have finished analysis (scored, unscored, or failed) — drives progress UI |
| `createdAt` | datetime | |

**Validation rules**: `location` required, non-empty. `filters` values must match the
Realtor API's accepted ranges/enums (validated with Zod before the search is created).

**State transitions**: `queued` → `in_progress` (Realtor results fetched, queue started)
→ `complete` (all properties finished) or `failed` (Realtor API call itself failed —
spec edge case / FR-011).

## PropertyListing

One property returned by a search (spec: **Property Listing** entity, FR-002, FR-008).

| Field | Type | Notes |
|-------|------|-------|
| `id` | string (uuid), PK | |
| `searchId` | string, FK → Search | |
| `realtorPropertyId` | string | From Realtor API `property_id` |
| `realtorListingId` | string | From Realtor API `listing_id` |
| `addressLine`, `city`, `state`, `postalCode` | string, nullable | |
| `price` | integer, nullable | |
| `beds`, `baths`, `sqft`, `lotSqft`, `yearBuilt` | numeric, nullable | |
| `propertyType` | string, nullable | |
| `primaryPhotoUrl` | string, nullable | |
| `photoUrls` | JSON array of string | Fetched via `fetchPropertyPhotos` for the analysis step |
| `description` | text, nullable | Listing remarks text used as analysis input |
| `listUrl` | string, nullable | Permalink shown to the user |

**Validation rules**: A listing missing both `photoUrls` and `description` is exactly
the case that produces an "unscored" `ConditionAssessment` (spec edge case, FR-009) — no
special validation blocks ingestion; the listing is always stored.

**Relationships**: many `PropertyListing` per `Search`; exactly one `ConditionAssessment`
per `PropertyListing`.

## ConditionAssessment

The scoring outcome for one property within one search (spec: **Condition Assessment**
entity, FR-003, FR-004, FR-009).

| Field | Type | Notes |
|-------|------|-------|
| `id` | string (uuid), PK | |
| `propertyListingId` | string, FK → PropertyListing, unique | 1:1 with the listing |
| `promptTemplateId` | string, FK → PromptTemplate | Which prompt version produced this result |
| `modelIdentifier` | string | Which configured chat model produced this result (from `lib/langchain/models.ts`) |
| `status` | enum: `queued` \| `processing` \| `scored` \| `unscored` \| `failed` | Doubles as this property's position in the queue (see research.md §5) |
| `score` | integer 0–100, nullable | Set only when `status = scored`; 0 = best condition, 100 = worst (FR-004) |
| `rationale` | text, nullable | Set when `status = scored`; explains the score (FR-008) |
| `unscoredReason` | string, nullable | Set when `status = unscored` (e.g., "no photos or description available") (FR-009) |
| `startedAt`, `completedAt` | datetime, nullable | |

**Validation rules**: `score` only valid 0–100 and only present alongside `status =
scored`; exactly one of `score`/`unscoredReason` is set, never both — enforced by the
structured-output schema in `propertyConditionChain.ts` (research.md §3) before the row
is written.

**State transitions**: `queued` → `processing` → (`scored` | `unscored` | `failed`).
`failed` covers analysis-step errors (e.g., model call error) distinct from
`unscored` (insufficient input data) — both display in the UI, but with different
messaging.

## PromptTemplate

The tunable prompt driving property analysis (spec is silent here; this entity exists
to satisfy the admin-UI requirement from the plan input).

| Field | Type | Notes |
|-------|------|-------|
| `id` | string (uuid), PK | |
| `name` | string | Human-readable label shown in the admin UI |
| `content` | text | The prompt template text/instructions passed to the chain |
| `isActive` | boolean | Exactly one row is active at a time; new searches load the active template at start (research.md §7) |
| `updatedAt` | datetime | |

**Validation rules**: Exactly one `PromptTemplate` row has `isActive = true` at all
times; activating one deactivates all others (enforced transactionally in the
repository layer, not left to the UI).

## Search Result Set (derived view, not a stored table)

The spec's **Search Result Set** entity is the read-time join of one `Search` with all
its `PropertyListing` rows and their `ConditionAssessment`, ordered by `score DESC NULLS
LAST` (scored properties worst-first, unscored/failed properties after — FR-007, FR-009).
It is computed on read rather than persisted separately, since it is fully derivable
from the three tables above and keeping it as a view avoids a duplicated, driftable copy
of the same data.
