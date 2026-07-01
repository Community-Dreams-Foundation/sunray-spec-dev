# Implementation Plan: Property Condition Scoring

**Branch**: `001-property-condition-scoring` | **Date**: 2026-07-01 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `/specs/001-property-condition-scoring/spec.md`

## Summary

Build a single Next.js application where a user submits a location + filter search,
the server pulls matching listings from the Realtor.com public GraphQL API, and each
listing is fed through a LangChain-based agent (with bounded concurrency, since scores
are independent per property) that scores its condition 0–100 (worse condition = higher
score) from its photos and description. Results persist in a local SQLite file and
stream to a per-search results page as they complete, ranked worst-first. An admin page
lets an operator edit the prompt driving the condition analysis — changes apply only to
searches started afterward. There is no login or per-user/session scoping: search
history is a single shared list visible to anyone using the app. The project is built
test-first (TDD) with a small, focused Vitest suite per module rather than exhaustive
coverage.

## Technical Context

**Language/Version**: TypeScript 5.x on Node.js 20 LTS

**Primary Dependencies**: Next.js (App Router + Route Handlers, single project for UI
and server), LangChain.js (`@langchain/core` plus one swappable chat-model adapter
package per provider, e.g. `@langchain/openai`), Drizzle ORM with the `better-sqlite3`
driver (typed access to the local SQLite file), Zod (request/response and structured
LLM-output validation), Tailwind CSS (single utility CSS layer — no component-kit
dependency)

**Storage**: A single SQLite file on the Next.js server's filesystem (e.g., `data/app.db`),
holding searches, property listings, condition assessments, and prompt templates

**Testing**: Test-first (TDD) with Vitest — a small, focused unit/integration test
precedes each implementation task (route handlers, queue runner, chain construction);
tests are intentionally lightweight, not exhaustive. Playwright smoke tests are optional
and out of scope for the initial build

**Target Platform**: Single self-hosted Node.js server process (not deployed to a
stateless/edge runtime, since the SQLite file requires a persistent local filesystem
and the property queue runs in-process)

**Project Type**: Web application — one Next.js project serves both the UI and the
server-side API; no separate frontend/backend projects

**Performance Goals**: First scored property visible within 30s of search submission
(spec SC-001); a typical 20-property search fully scored within 5 minutes (spec SC-002)

**Constraints**: Single SQLite file implies a single writer process — acceptable for a
prototype with one running server instance; not addressed further per constitution
Principle IV (demonstration-scope simplicity)

**Scale/Scope**: Single-instance prototype; no per-user/session scoping (single shared
search history); tens of properties per search, analyzed with bounded concurrency (spec
Assumptions)

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Check | Result |
|-----------|-------|--------|
| I. Minimal Dependency Footprint | Only Next.js (framework, not a UI kit) + Tailwind (one utility CSS layer) are added for UI. No component library (MUI/Chakra/Ant/shadcn bundle) is introduced; the agentic-chat/progress UI is hand-built React, not a chat-widget package. | PASS |
| II. Asynchronous-First Agent Execution | Properties are processed by an async, non-blocking, bounded-concurrency queue runner (spec FR-003 — scores are independent, so concurrency is safe); progress is pushed to the client over Server-Sent Events. No property analysis blocks a request thread. Note: the `better-sqlite3` driver used for persistence is itself synchronous — see research.md §4 for why this is an accepted, justified exception (sub-millisecond local writes, not the agent's core async work) rather than a violation. | PASS (with documented exception) |
| III. Result Visibility | Results stream to the page as each property finishes (SSE); every property ends up visibly scored or visibly marked unscored (spec FR-009); nothing is computed and hidden. | PASS |
| IV. Demonstration-Scope Simplicity (YAGNI) | No external queue/broker (Redis, BullMQ, etc.) — a DB-status-backed in-process runner is used instead. No accounts/login system — history is scoped to an anonymous session cookie per spec clarification. SQLite instead of a hosted database. | PASS |
| V. Clean, Industry-Standard Code Structure | Code is split into conventional Next.js App Router areas (`app/` routes) plus clearly separated `lib/` modules per concern (Realtor client, LangChain chain construction, queue runner, DB schema/repository) — see Project Structure below. | PASS |

No violations — the Complexity Tracking table is not needed for this feature.

## Project Structure

### Documentation (this feature)

```text
specs/001-property-condition-scoring/
├── plan.md              # This file (/speckit-plan command output)
├── research.md          # Phase 0 output (/speckit-plan command)
├── data-model.md        # Phase 1 output (/speckit-plan command)
├── quickstart.md        # Phase 1 output (/speckit-plan command)
├── contracts/           # Phase 1 output (/speckit-plan command)
│   └── openapi.yaml
└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)
```

### Source Code (repository root)

```text
app/
├── page.tsx                                   # Search form (landing page) — US1
├── searches/
│   ├── page.tsx                                # Search history list — US3
│   └── [searchId]/
│       ├── page.tsx                            # Results page for one search — US1, US2
│       └── properties/[propertyId]/page.tsx    # Single property detail + rationale — US2
├── admin/
│   └── prompts/
│       └── page.tsx                            # Admin UI to tune the LangChain prompt
└── api/
    ├── searches/
    │   ├── route.ts                            # POST create search, GET list history
    │   └── [searchId]/
    │       ├── route.ts                        # GET search + result set
    │       ├── stream/route.ts                 # GET SSE progress stream
    │       └── properties/[propertyId]/route.ts # GET one property + assessment
    └── admin/
        └── prompts/
            ├── route.ts                        # GET active prompt template(s)
            └── [promptId]/route.ts             # PUT update a prompt template

lib/
├── realtor/
│   ├── client.server.ts        # Realtor GraphQL client (ported from provided snippet)
│   └── types.ts                # Listing / RawFilters types
├── langchain/
│   ├── models.ts                # Chat-model provider registry, selected via env config
│   ├── propertyConditionChain.ts # Prompt + model + structured-output chain for scoring
│   └── prompts.ts               # Default prompt template + active-template loader
├── queue/
│   └── propertyQueue.ts         # Bounded-concurrency async runner + progress emitter
└── db/
    ├── schema.ts                # Drizzle schema: searches, property_listings,
    │                             #   condition_assessments, prompt_templates
    ├── client.ts                # SQLite connection (better-sqlite3 + drizzle)
    └── repository.ts            # Typed query functions used by routes/queue

data/
└── app.db                       # SQLite file (gitignored)

tests/
├── unit/
└── integration/
```

No session module — searches, results, and prompt templates are all globally visible;
there is no per-user/session identity anywhere in the codebase (spec FR-014).

**Structure Decision**: Single Next.js project (App Router). UI pages and server-side
Route Handlers live in the same `app/` tree, matching idiomatic Next.js structure; all
business logic (Realtor client, LangChain chain, queue, persistence) is isolated under
`lib/` by concern so routes stay thin and each module is independently testable —
satisfying constitution Principle V without introducing a separate backend project.

## Complexity Tracking

*No constitution violations — this section is intentionally empty.*
