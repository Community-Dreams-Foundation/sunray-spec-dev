# Quickstart: Property Condition Scoring

Validates the feature end-to-end once implemented. See `data-model.md` for schema
details and `contracts/openapi.yaml` for the exact API shapes referenced below.

## Prerequisites

- Node.js 20 LTS and a package manager (npm/pnpm)
- An API key for the configured LangChain chat-model provider (e.g., `OPENAI_API_KEY`
  for the default OpenAI adapter — see `lib/langchain/models.ts`)
- No external database server required — SQLite is a local file

## Setup

```bash
npm install
cp .env.example .env        # set MODEL_PROVIDER, OPENAI_API_KEY (or chosen provider's key)
npm run db:migrate          # creates/updates data/app.db from lib/db/schema.ts
npm run dev                 # starts the Next.js app
```

## Scenario 1 — Search and see ranked, worst-first results (US1)

1. Open the app's landing page and enter a location (e.g., a city and state) with no
   other filters.
2. Submit the search — you should be redirected to `/searches/{searchId}`.
3. **Expected**: within ~30 seconds, the first analyzed property appears on the page
   (SC-001). As more properties finish, the list grows and stays sorted with the
   highest condition score (worst condition) at the top and the lowest at the bottom
   (FR-007). A visible progress indicator (e.g., "12 / 20 analyzed") updates as the
   queue works through the list (FR-005).
4. **Expected**: once complete (within ~5 minutes for ~20 properties, SC-002), every
   property in the list shows either a 0–100 score or an explicit "unscored" marker —
   none are missing from the list (SC-003, FR-009).

## Scenario 2 — Inspect why a property scored the way it did (US2)

1. From the results page in Scenario 1, click any scored property.
2. **Expected**: its photos, description, address, price, and a written rationale for
   its score are shown (FR-008).
3. Click a property that shows "unscored" (or construct one by searching an area with a
   listing lacking photos/description).
4. **Expected**: the page states condition could not be assessed and explains why (e.g.,
   "no photos available").

## Scenario 3 — Revisit a past search (US3)

1. Navigate to the search history page (`/searches`).
2. **Expected**: the search from Scenario 1 appears with its original criteria and date
   (FR-013).
3. Open it.
4. **Expected**: the same ranked results and scores reappear immediately, with no
   re-analysis performed (SC-005).

## Scenario 4 — Tune the analysis prompt (admin)

1. Navigate to `/admin/prompts`.
2. Edit the active prompt's content (e.g., add an instruction to weigh roof damage more
   heavily) and save.
3. Run a new search.
4. **Expected**: the new search's `ConditionAssessment` rows record the prompt template
   that was active when *that* search started (`promptTemplateId`), and its scores
   reflect the updated instructions; a search already in progress when the prompt was
   edited continues using the template it started with (research.md §7).

## Scenario 5 — Error handling

1. Submit a search with an invalid/empty location.
   **Expected**: a clear validation error, no search is created (FR-001).
2. Temporarily point the Realtor client at an invalid endpoint (or simulate a network
   failure) and submit a search.
   **Expected**: the search is marked `failed` and the UI shows a clear error message,
   not an indefinite loading state (FR-011).
3. Submit a search for a location known to return zero results.
   **Expected**: the results page clearly states no properties matched (FR-010).
