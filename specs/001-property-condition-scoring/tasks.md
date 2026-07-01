---

description: "Task list for Property Condition Scoring"
---

# Tasks: Property Condition Scoring

**Input**: Design documents from `/specs/001-property-condition-scoring/`

**Prerequisites**: plan.md, spec.md, data-model.md, contracts/openapi.yaml, research.md, quickstart.md (all present)

**Tests**: Not explicitly requested in spec.md, so no dedicated test-writing tasks are
included. `research.md` §9 already selects Vitest as the testing tool for when tests are
added; Setup wires it up (T004) so it's ready to use.

**Organization**: Tasks are grouped by user story from spec.md (US1–US3). A fourth group
(US4) covers the admin prompt-tuning capability, which was introduced during `/speckit-plan`
from the user's implementation request rather than being one of spec.md's numbered
priorities — it is treated the same way (its own independently testable increment) for
task-tracking purposes, and depends only on the Foundational phase, not on US1–US3.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3, US4)
- Paths are relative to the repository root (single Next.js project — see plan.md)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Project initialization per plan.md's Technical Context and structure

- [ ] T001 Initialize the Next.js (App Router, TypeScript) project structure — create
      `app/`, `lib/`, `tests/`, `data/` directories, `next.config.ts`, `tsconfig.json`
      at the repository root
- [ ] T002 Initialize `package.json` with core dependencies: `next`, `react`,
      `react-dom`, `typescript`, `@langchain/core`, `@langchain/openai`, `drizzle-orm`,
      `better-sqlite3`, `drizzle-kit`, `zod`
- [ ] T003 [P] Configure Tailwind CSS: `tailwind.config.ts`, `postcss.config.js`,
      `app/globals.css`
- [ ] T004 [P] Configure Vitest (`vitest.config.ts`) and add `dev`/`build`/`db:migrate`/
      `test` scripts to `package.json`
- [ ] T005 [P] Create `.env.example` documenting `MODEL_PROVIDER`, `OPENAI_API_KEY`,
      `SESSION_SECRET`
- [ ] T006 [P] Update `.gitignore` to exclude `data/app.db` and `.env`

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core infrastructure every user story depends on

**⚠️ CRITICAL**: No user story work can begin until this phase is complete

- [ ] T007 Define the Drizzle schema for `searches`, `property_listings`,
      `condition_assessments`, and `prompt_templates` in `lib/db/schema.ts` per
      `data-model.md`
- [ ] T008 Implement the SQLite connection (`better-sqlite3`) and Drizzle client in
      `lib/db/client.ts`, plus `drizzle.config.ts`
- [ ] T009 Generate and run the initial migration creating `data/app.db`
      (`npm run db:migrate`)
- [ ] T010 [P] Implement repository functions for Search, PropertyListing,
      ConditionAssessment, and PromptTemplate CRUD in `lib/db/repository.ts`
- [ ] T011 [P] Seed a default, active `PromptTemplate` row via a seed script in
      `lib/db/seed.ts` so scoring works out of the box (research.md §7)
- [ ] T012 [P] Implement the anonymous session-cookie helper (get-or-create session id,
      HTTP-only cookie) in `lib/session.ts`
- [ ] T013 [P] Port the Realtor GraphQL client from the provided snippet into
      `lib/realtor/client.server.ts` and `lib/realtor/types.ts`
- [ ] T014 [P] Implement the LangChain chat-model provider registry (env-driven
      selection behind a `BaseChatModel` interface) in `lib/langchain/models.ts`
- [ ] T015 [P] Build the shared app shell/layout with Tailwind globals and a nav
      (Search link) in `app/layout.tsx`

**Checkpoint**: Foundation ready — user story implementation can now begin.

---

## Phase 3: User Story 1 - Search and rank properties by condition (Priority: P1) 🎯 MVP

**Goal**: Submit a location + filters search, fetch listings from Realtor, analyze each
one's condition through LangChain, and show them ranked worst-condition-first as they
complete.

**Independent Test**: Submit a search for a location and confirm a results page appears
listing properties in descending order of condition score, with already-scored
properties visible before the whole batch finishes.

### Implementation for User Story 1

- [ ] T016 [P] [US1] Define the Zod schema for search filters (location required;
      optional price/beds/baths/sqft/lot/year ranges, garage, property types, sort) in
      `lib/validation/searchFilters.ts`, mirroring the Realtor `RawFilters` shape
- [ ] T017 [US1] Implement `propertyConditionChain` (prompt + active model + Zod
      structured-output schema for `{score, rationale}` or `{unscored, reason}`) in
      `lib/langchain/propertyConditionChain.ts`
- [ ] T018 [US1] Implement the active-prompt-template loader in
      `lib/langchain/prompts.ts` (reads the active `PromptTemplate` via the repository
      once per search, per research.md §7)
- [ ] T019 [US1] Implement the sequential queue runner in `lib/queue/propertyQueue.ts`
      (processes `PropertyListing` rows one at a time, updates each
      `ConditionAssessment`'s status/score/rationale/unscoredReason, emits progress
      events)
- [ ] T020 [US1] Implement `POST /api/searches` in `app/api/searches/route.ts`
      (validate filters with T016's schema, call the Realtor client, persist `Search` +
      `PropertyListing` rows, start the queue, mark the search `failed` with a clear
      reason if the Realtor call itself errors — FR-011)
- [ ] T021 [US1] Implement `GET /api/searches/[searchId]` in
      `app/api/searches/[searchId]/route.ts` (return the search plus its joined,
      worst-first-ranked result set — FR-007)
- [ ] T022 [US1] Implement the `GET /api/searches/[searchId]/stream` SSE endpoint in
      `app/api/searches/[searchId]/stream/route.ts`, streaming `propertyQueue` progress
      events to the client
- [ ] T023 [P] [US1] Build the search form page in `app/page.tsx` (location required
      plus the full filter set, submitting redirects to `/searches/[searchId]`)
- [ ] T024 [US1] Build the results page in `app/searches/[searchId]/page.tsx`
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

- [ ] T025 [P] [US2] Implement
      `GET /api/searches/[searchId]/properties/[propertyId]` in
      `app/api/searches/[searchId]/properties/[propertyId]/route.ts`
- [ ] T026 [US2] Build the property detail page in
      `app/searches/[searchId]/properties/[propertyId]/page.tsx` (photos, description,
      address, price, score + rationale, or the unscored reason — FR-008/FR-009)
- [ ] T027 [US2] Link each property row on the results page to its detail page in
      `app/searches/[searchId]/page.tsx`

**Checkpoint**: User Story 2 is independently testable alongside User Story 1.

---

## Phase 5: User Story 3 - Revisit a past search (Priority: P3)

**Goal**: Let a user see a list of their own past searches and reopen the saved, ranked
results for any of them without re-running the search.

**Independent Test**: Run a search, navigate away, then return via a search history
list and confirm the same ranked results reappear unchanged.

### Implementation for User Story 3

- [ ] T028 [US3] Add a `GET` handler (list past searches for the current session) to
      `app/api/searches/route.ts`, alongside the existing `POST` handler
- [ ] T029 [US3] Build the search history page in `app/searches/page.tsx` (list past
      searches with criteria/date, linking into each one's results page — FR-013)
- [ ] T030 [P] [US3] Add a "History" navigation link to the app shell in
      `app/layout.tsx`

**Checkpoint**: All three of spec.md's user stories (US1–US3) are independently
functional.

---

## Phase 6: User Story 4 - Tune the property-analysis prompt (Priority: P4, plan-level addition)

**Goal**: Let an operator edit the prompt driving property condition analysis from an
admin page, without a redeploy.

**Independent Test**: Edit the active prompt's content, run a new search, and confirm
that search's assessments record the prompt template active when it started and reflect
the updated instructions.

### Implementation for User Story 4

- [ ] T031 [P] [US4] Implement `GET /api/admin/prompts` in
      `app/api/admin/prompts/route.ts` (list templates and which one is active)
- [ ] T032 [P] [US4] Implement `PUT /api/admin/prompts/[promptId]` in
      `app/api/admin/prompts/[promptId]/route.ts` (update content and/or activate,
      deactivating all other templates transactionally)
- [ ] T033 [US4] Build the admin prompts page in `app/admin/prompts/page.tsx` (list,
      edit, and activate templates)
- [ ] T034 [US4] Add an "Admin" navigation link to the app shell in `app/layout.tsx`

**Checkpoint**: Admin prompt tuning is independently testable.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Improvements that affect multiple user stories

- [ ] T035 [P] Add not-found handling for invalid `searchId`/`propertyId` in
      `app/searches/[searchId]/not-found.tsx` and
      `app/searches/[searchId]/properties/[propertyId]/not-found.tsx`
- [ ] T036 [P] Write `README.md` with setup/run instructions at the repository root
- [ ] T037 Code structure/naming review pass across `lib/` and `app/` against
      constitution Principle V (module boundaries, naming, no god-files)
- [ ] T038 Run all five `quickstart.md` validation scenarios end-to-end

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

- T007 → T008 → T009 (schema → client → migration) must run in that order; T010–T015
  can then run in parallel
- T017 (chain) depends on T014 (model registry) and T011 (seeded prompt); T018 depends
  on T010 (repository) and T011
- T019 (queue) depends on T010, T017, T018
- T020 depends on T013, T016, T010, T019
- T021 depends on T010
- T022 depends on T019
- T024 depends on T021, T022
- T028 extends the same file as T020 (`app/api/searches/route.ts`) — must run after T020
- T027 extends the same file as T024 (`app/searches/[searchId]/page.tsx`) — must run
  after T024
- T030 and T034 both extend `app/layout.tsx` (created in T015) — run sequentially with
  respect to each other, not in parallel

### Parallel Opportunities

- All Setup tasks marked [P] (T003–T006) can run together once T001/T002 land
- Foundational tasks T010–T015 can all run in parallel once T007–T009 are done
- Once Foundational is complete, US1, US3, and US4 phases have no cross-story file
  overlap and can be staffed in parallel (US2 touches a file US1 also touches, so is
  best sequenced right after US1)

---

## Parallel Example: Phase 2 (Foundational)

```bash
# After T007-T009 (schema, client, migration) complete, launch together:
Task: "Implement repository functions in lib/db/repository.ts"
Task: "Seed a default active PromptTemplate row in lib/db/seed.ts"
Task: "Implement anonymous session-cookie helper in lib/session.ts"
Task: "Port the Realtor GraphQL client into lib/realtor/client.server.ts"
Task: "Implement the LangChain chat-model provider registry in lib/langchain/models.ts"
Task: "Build the shared app shell/layout in app/layout.tsx"
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup
2. Complete Phase 2: Foundational (blocks everything)
3. Complete Phase 3: User Story 1
4. **STOP and VALIDATE**: run Scenario 1 from `quickstart.md`
5. Demo if ready — this alone delivers the product's entire value proposition

### Incremental Delivery

1. Setup + Foundational → foundation ready
2. Add User Story 1 → validate with quickstart Scenario 1 → MVP demo
3. Add User Story 2 → validate with Scenario 2
4. Add User Story 3 → validate with Scenario 3
5. Add User Story 4 (admin) → validate with Scenario 4
6. Polish → validate with Scenario 5 (error handling) and a full quickstart re-run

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
- No test-writing tasks were generated (not requested in spec.md); Vitest is wired up in
  Setup (T004) so tests can be added later without extra configuration
- Commit after each task or logical group
- Stop at any checkpoint to validate that story independently against `quickstart.md`
