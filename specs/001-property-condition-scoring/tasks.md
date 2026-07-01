---

description: "Task list for Property Condition Scoring"
---

# Tasks: Property Condition Scoring

**Input**: Design documents from `/specs/001-property-condition-scoring/`

**Prerequisites**: plan.md, spec.md, data-model.md, contracts/openapi.yaml, research.md, quickstart.md (all present)

**Tests**: TDD is used (per project decision, recorded in research.md §9): each
non-trivial module gets one small, focused failing test before its implementation task.
Tests are intentionally lightweight — one file per module, not exhaustive edge-case
matrices. Purely presentational UI pages and thin passthrough wiring are not
test-first; they're validated manually via `quickstart.md`.

**Organization**: Tasks are grouped by user story from spec.md. All four user stories
(US1–US4) are now backed by spec.md — User Story 4 (admin prompt tuning) was formalized
into the spec during a later `/speckit-clarify` session after originally being a
plan-only addition.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Paths are relative to the repository root (single Next.js project — see plan.md)
- "Write a failing test... / Implement ... to make it pass" pairs are TDD red→green
  steps: do not skip the red step even though it feels redundant for simple modules.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization per plan.md's Technical Context and structure

- [X] T001 Initialize the Next.js (App Router, TypeScript) project structure — create
      `app/`, `lib/`, `tests/`, `data/` directories, `next.config.ts`, `tsconfig.json`
      at the repository root
- [X] T002 Initialize `package.json` with core dependencies: `next`, `react`,
      `react-dom`, `typescript`, `@langchain/core`, `@langchain/openai`, `drizzle-orm`,
      `better-sqlite3`, `drizzle-kit`, `zod`, `vitest`
- [X] T003 [P] Configure Tailwind CSS: `postcss.config.mjs`, `app/globals.css`
      (Tailwind v4 is CSS-config-first — no `tailwind.config.ts` needed)
- [X] T004 [P] Configure Vitest (`vitest.config.ts`) and add `dev`/`build`/`db:migrate`/
      `test` scripts to `package.json` — this must work before any TDD task below can
      run its red step
- [X] T005 [P] Create `.env.example` documenting `MODEL_PROVIDER`, `OPENAI_API_KEY`
- [X] T006 [P] Update `.gitignore` to exclude `data/app.db` and `.env`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure every user story depends on. There is no session or
user-identity module anywhere — search history is a single shared list (spec FR-014).

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [X] T007 Define the Drizzle schema for `searches` (no owner/session field),
      `property_listings`, `condition_assessments`, and `prompt_templates` in
      `lib/db/schema.ts` per `data-model.md`
- [X] T008 Implement the SQLite connection (`better-sqlite3`) and Drizzle client in
      `lib/db/client.ts`, plus `drizzle.config.ts`
- [X] T009 Generate and run the initial migration creating `data/app.db`
      (`npm run db:migrate`)
- [X] T010 [P] Write failing unit tests for Search/PropertyListing/ConditionAssessment/
      PromptTemplate CRUD (against a temp SQLite file) in `tests/unit/repository.test.ts`
- [X] T011 [P] Implement repository functions in `lib/db/repository.ts` to make T010
      pass
- [X] T012 [P] Seed a default, active `PromptTemplate` row via a seed script in
      `lib/db/seed.ts` so scoring works out of the box (research.md §7)
- [X] T013 [P] Write a failing unit test for Realtor listing normalization in
      `tests/unit/realtor.client.test.ts`
- [X] T014 [P] Port the Realtor GraphQL client from the provided snippet into
      `lib/realtor/client.server.ts` and `lib/realtor/types.ts` to make T013 pass
- [X] T015 [P] Implement the LangChain chat-model provider registry (env-driven
      selection behind a `BaseChatModel` interface) in `lib/langchain/models.ts`
- [X] T016 [P] Build the shared app shell/layout with Tailwind globals and a nav
      (Search link) in `app/layout.tsx`

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Search and rank properties by condition (Priority: P1) 🎯 MVP

**Goal**: Submit a location + filters search, fetch listings from Realtor, analyze each
one's condition through LangChain with bounded concurrency (spec FR-003 — scores are
independent per property), and show them ranked worst-condition-first as they complete.

**Independent Test**: Submit a search for a location and confirm a results page appears
listing properties in descending order of condition score, with already-scored
properties visible before the whole batch finishes.

### Implementation for User Story 1

- [X] T017 [P] [US1] Write a failing unit test for the search-filters validation
      schema (location required; optional ranges/enums) in
      `tests/unit/searchFilters.test.ts`
- [X] T018 [US1] Implement the Zod schema in `lib/validation/searchFilters.ts`,
      mirroring the Realtor `RawFilters` shape, to make T017 pass
- [X] T019 [P] [US1] Write a failing unit test for `propertyConditionChain`'s
      structured-output schema — asserts a `{score 0-100, rationale}` or
      `{unscored: true, reason}` shape — in `tests/unit/propertyConditionChain.test.ts`
- [X] T020 [US1] Implement `propertyConditionChain` (prompt + active model + Zod
      structured-output schema) in `lib/langchain/propertyConditionChain.ts` to make
      T019 pass
- [X] T021 [US1] Implement the active-prompt-template loader in
      `lib/langchain/prompts.ts` (reads the active `PromptTemplate` via the repository
      once per search, per research.md §7 and spec FR-016)
- [X] T022 [P] [US1] Write a failing unit test for `propertyQueue`'s state transitions
      (`queued`→`processing`→`scored`/`unscored`/`failed`) and its bounded-concurrency
      limit (no more than N in-flight at once) in `tests/unit/propertyQueue.test.ts`
- [X] T023 [US1] Implement the bounded-concurrency queue runner in
      `lib/queue/propertyQueue.ts` to make T022 pass
- [X] T024 [P] [US1] Write a failing integration test for `POST /api/searches`
      (validation error path, successful persistence, Realtor-failure → `failed`
      status per FR-011) in `tests/integration/searches.post.test.ts`
- [X] T025 [US1] Implement `POST /api/searches` in `app/api/searches/route.ts` to make
      T024 pass (validate with T018's schema, call the Realtor client, persist `Search`
      + `PropertyListing` rows, start the queue)
- [X] T026 [P] [US1] Write a failing integration test for `GET /api/searches/[searchId]`
      asserting worst-first ordering with unscored properties last (FR-007, FR-009) in
      `tests/integration/searches.get.test.ts`
- [X] T027 [US1] Implement `GET /api/searches/[searchId]` in
      `app/api/searches/[searchId]/route.ts` to make T026 pass
- [X] T028 [US1] Implement the `GET /api/searches/[searchId]/stream` SSE endpoint in
      `app/api/searches/[searchId]/stream/route.ts`, streaming `propertyQueue` progress
      events (verified manually via `quickstart.md` Scenario 1 — SSE streaming isn't
      given a dedicated automated test, kept lightweight per the TDD scope)
- [X] T029 [P] [US1] Build the search form page in `app/page.tsx` (location required
      plus the full filter set, submitting redirects to `/searches/[searchId]`)
- [X] T030 [US1] Build the results page in `app/searches/[searchId]/page.tsx`
      (subscribe to the SSE stream, live-render the ranked list with a progress
      indicator, show a zero-results message per FR-010, show a search-failed message
      per FR-011)

**Checkpoint**: User Story 1 is fully functional and independently testable — this is
the MVP.

---

## Phase 4: User Story 2 - Understand why a property was scored (Priority: P2)

**Goal**: Let a user open a property from the results page and see its photos,
description, and the reasoning behind its score (or why it couldn't be scored).

**Independent Test**: Open any scored property from a results page and confirm its
photos, description, and condition rationale are displayed; open an unscored property
and confirm the explanation is shown.

### Implementation for User Story 2

- [X] T031 [P] [US2] Write a failing integration test for
      `GET /api/searches/[searchId]/properties/[propertyId]` (scored and unscored
      cases) in `tests/integration/property.test.ts`
- [X] T032 [US2] Implement the route in
      `app/api/searches/[searchId]/properties/[propertyId]/route.ts` to make T031 pass
- [X] T033 [US2] Build the property detail page in
      `app/searches/[searchId]/properties/[propertyId]/page.tsx` (photos, description,
      address, price, score + rationale, or the unscored reason — FR-008/FR-009)
- [X] T034 [US2] Link each property row on the results page to its detail page in
      `app/searches/[searchId]/page.tsx`

**Checkpoint**: User Story 2 is independently testable alongside User Story 1.

---

## Phase 5: User Story 3 - Revisit a past search (Priority: P3)

**Goal**: Let anyone see the shared list of past searches and reopen the saved, ranked
results for any of them without re-running the search.

**Independent Test**: Run a search, navigate away, then return via the search history
list and confirm the same ranked results reappear unchanged.

### Implementation for User Story 3

- [X] T035 [P] [US3] Write a failing integration test for `GET /api/searches` (lists
      all past searches, no filtering by any owner) in
      `tests/integration/searches.list.test.ts`
- [X] T036 [US3] Add the `GET` handler to `app/api/searches/route.ts`, alongside the
      existing `POST` handler, to make T035 pass
- [X] T037 [US3] Build the search history page in `app/searches/page.tsx` (list past
      searches with criteria/date, linking into each one's results page — FR-013)
- [X] T038 [P] [US3] Add a "History" navigation link to the app shell in
      `app/layout.tsx`

**Checkpoint**: All three of spec.md's original user stories (US1–US3) are
independently functional.

---

## Phase 6: User Story 4 - Tune the property-analysis prompt (Priority: P4)

**Goal**: Let an operator edit the prompt driving property condition analysis from an
admin page; changes apply only to searches started afterward (FR-016).

**Independent Test**: Edit the active prompt's content, run a new search, and confirm
that search's assessments record the prompt template active when it started and reflect
the updated instructions, while an already-completed search is unaffected.

### Implementation for User Story 4

- [X] T039 [P] [US4] Write a failing integration test for
      `GET /api/admin/prompts` and `PUT /api/admin/prompts/[promptId]` — covering
      "activating one deactivates all others" and "editing doesn't retroactively change
      already-started searches" (FR-016) — in `tests/integration/adminPrompts.test.ts`
- [X] T040 [P] [US4] Implement `GET /api/admin/prompts` in
      `app/api/admin/prompts/route.ts` to make the relevant half of T039 pass
- [X] T041 [US4] Implement `PUT /api/admin/prompts/[promptId]` in
      `app/api/admin/prompts/[promptId]/route.ts` (update content and/or activate,
      deactivating all other templates transactionally) to make T039 pass
- [X] T042 [US4] Build the admin prompts page in `app/admin/prompts/page.tsx` (list,
      edit, and activate templates)
- [X] T043 [US4] Add an "Admin" navigation link to the app shell in `app/layout.tsx`

**Checkpoint**: Admin prompt tuning is independently testable.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [X] T044 [P] Add not-found handling for invalid `searchId`/`propertyId`. Adapted
      during implementation: the results/property pages are client components that
      already render a clear inline message when their fetch returns 404 (satisfying
      the requirement directly), so segment-level `not-found.tsx` files under
      `[searchId]`/`[propertyId]` would never actually fire for that case — that
      mechanism only triggers on framework-level route-matching failures. Added a
      single root `app/not-found.tsx` instead, which covers genuinely unmatched URLs.
- [X] T045 [P] Write `README.md` with setup/run instructions at the repository root
- [X] T046 Code structure/naming review pass across `lib/` and `app/` against
      constitution Principle V (module boundaries, naming, no god-files). No god-files
      found (largest is `lib/db/repository.ts` at 370 lines, but it's one cohesive
      concern — all data access — organized into clearly commented per-entity
      sections); naming and file-per-route/page conventions are consistent with Next.js
      App Router idioms throughout. Removed the `lint` npm script, which called
      `next lint` despite ESLint never being installed — a broken script is worse than
      no script.
- [X] T047 Run the full Vitest suite (`npm test`) and confirm everything is green — 10
      files, 33 tests, all passing.
- [X] T048 Ran what's safely runnable without spending the user's API budget or
      depending on unconfirmed live-endpoint availability: started a real dev server,
      hit `/`, `/searches`, `/admin/prompts` (all 200), confirmed
      `GET /api/admin/prompts` returns the seeded default template, submitted a real
      search against the live Realtor.com endpoint ("Boston, MA", max $300k) which
      returned 42 real listings with real photos, and confirmed that with no
      `OPENAI_API_KEY` configured every property was gracefully marked `failed` with a
      clear message (FR-011-style error handling) rather than crashing or hanging —
      the search still reached `status: complete`. Did **not** run the actual
      condition-scoring calls (Scenarios 1/2 fully, Scenario 4) since that needs the
      user's own `OPENAI_API_KEY` and incurs real API cost; see the completion report
      for how to finish this validation.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Setup — BLOCKS all user stories
- **User Story 1 (Phase 3)**: Depends on Foundational only
- **User Story 2 (Phase 4)**: Depends on Foundational; reads data US1 creates, so it is
  most naturally built after US1 exists to test against, but has no new blocking
  infrastructure of its own
- **User Story 3 (Phase 5)**: Depends on Foundational; likewise most naturally
  demonstrated after US1 has produced at least one search
- **User Story 4 (Phase 6)**: Depends on Foundational only (PromptTemplate table +
  repository) — does not depend on US1–US3
- **Polish (Phase 7)**: Depends on all preceding phases being complete

### Within Each Phase

- T007 → T008 → T009 (schema → client → migration) must run in that order
- Each TDD pair is sequential with itself (test before its own implementation) but
  independent pairs may run in parallel: (T010→T011), (T013→T014), T012, T015, T016 can
  all proceed concurrently once T007–T009 land
- (T017→T018), (T019→T020) can run in parallel; T021 depends on T011 (repository) and
  T012 (seeded prompt)
- (T022→T023) depends on T011, T020, T021
- (T024→T025) depends on T014, T018, T011, T023
- (T026→T027) depends on T011
- T028 depends on T023
- T030 depends on T027, T028
- T036 extends the same file as T025 (`app/api/searches/route.ts`) — must run after T025
- T034 extends the same file as T030 (`app/searches/[searchId]/page.tsx`) — must run
  after T030
- T038 and T043 both extend `app/layout.tsx` (created in T016) — run sequentially with
  respect to each other, not in parallel

### Parallel Opportunities

- All Setup tasks marked [P] (T003–T006) can run together once T001/T002 land
- Foundational TDD pairs and standalone tasks (T010–T016) can mostly run in parallel
  once T007–T009 are done
- Once Foundational is complete, US1, US3, and US4 phases have no cross-story file
  overlap and can be staffed in parallel (US2 touches a file US1 also touches, so is
  best sequenced right after US1)

---

## Parallel Example: Phase 2 (Foundational)

```bash
# After T007-T009 (schema, client, migration) complete, launch together:
Task: "Write failing repository tests in tests/unit/repository.test.ts, then implement lib/db/repository.ts"
Task: "Seed a default active PromptTemplate row in lib/db/seed.ts"
Task: "Write failing Realtor client tests, then port the client into lib/realtor/client.server.ts"
Task: "Implement the LangChain chat-model provider registry in lib/langchain/models.ts"
Task: "Build the shared app shell/layout in app/layout.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (blocks everything)
3. Complete Phase 3: User Story 1 (red→green through each TDD pair)
4. **STOP and VALIDATE**: run Scenario 1 from `quickstart.md`, then `npm test`
5. Demo if ready — this alone delivers the product's entire value proposition

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. Add User Story 1 → validate with quickstart Scenario 1 + `npm test` → MVP demo
3. Add User Story 2 → validate with Scenario 2
4. Add User Story 3 → validate with Scenario 3
5. Add User Story 4 (admin) → validate with Scenario 4
6. Polish → validate with Scenario 5 (error handling) and a full quickstart + test-suite
   re-run

### Parallel Team Strategy

With multiple developers, once Foundational is done:

- Developer A: User Story 1 (the critical path — others read data it produces)
- Developer B: User Story 4 (admin prompt tuning — fully independent of US1–US3)
- Developer C: starts User Story 2/3 scaffolding against mocked data, then wires up to
  US1's real endpoints once available

---

## Notes

- [P] tasks = different files, no dependencies
- [Story] label maps each task to its user story for traceability
- TDD: write the failing test, confirm it fails for the expected reason, then implement
  until it passes — don't write the implementation first and backfill the test
- Commit after each task or logical group
- Stop at any checkpoint to validate that story independently against `quickstart.md`
