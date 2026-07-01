# Phase 0 Research: Property Condition Scoring

All Technical Context items had a directly stated or strongly implied answer from the
feature input (Next.js, LangChain, SQLite, admin prompt tuning, sequential queue). No
`NEEDS CLARIFICATION` markers remain. This document records the concrete decision,
rationale, and alternatives considered for each significant technical choice.

## 1. Application framework & structure

**Decision**: Next.js (App Router) as a single full-stack project — pages and API
Route Handlers in one codebase.

**Rationale**: Explicitly requested. App Router's Route Handlers give a clean place for
server-only code (Realtor client, LangChain calls, SQLite access) colocated with the UI
that renders their output, avoiding a separate backend service for a single-instance
prototype.

**Alternatives considered**: Separate Express/Fastify backend + a standalone frontend
(React/Vite) — rejected as unnecessary split for this scope (constitution Principle
IV); Next.js Pages Router — rejected in favor of the more current App Router, which has
first-class support for streaming responses (used for SSE progress).

## 2. LangChain integration & multi-model support

**Decision**: `@langchain/core` plus one thin adapter package per supported chat model
provider (starting with `@langchain/openai` for a vision-capable model). A single
`lib/langchain/models.ts` module resolves "which model to use" from environment
configuration and returns a `BaseChatModel` instance; the scoring chain in
`lib/langchain/propertyConditionChain.ts` is written entirely against that abstract
interface and never imports a provider package directly.

**Rationale**: LangChain's `BaseChatModel` abstraction is the standard mechanism for
writing model-agnostic chains in LangChain.js; isolating provider selection behind one
factory module means adding a second/third model provider later is a config + adapter
change, not a chain rewrite — directly satisfying the "modular ... can scale with
different models" requirement.

**Alternatives considered**: Hardcoding a single provider's SDK directly (e.g., calling
the OpenAI SDK inline) — rejected, it would defeat the "swap models" goal and re-couple
scoring logic to one vendor.

## 3. Structured condition-score output

**Decision**: Use LangChain's structured-output support (`.withStructuredOutput()`
against a Zod schema of `{ score: number (0-100), rationale: string }` or an
`unscored: true` variant) rather than parsing free-form text.

**Rationale**: Guarantees the queue/DB layer always receives a well-typed result or an
explicit failure, instead of needing brittle regex/JSON-extraction from prose — directly
supports spec FR-004/FR-009 (numeric score or explicit unscored state).

**Alternatives considered**: Manual prompt-and-parse of freeform text — rejected as
fragile and harder to validate; LangChain output parsers with retry-on-parse-failure
were considered as a fallback if a chosen model lacks native structured-output support.

## 4. Persistence layer

**Decision**: SQLite file accessed through Drizzle ORM with the `better-sqlite3` driver.

**Rationale**: A single file matches the "SQLite file on the app server end" requirement
directly. Drizzle is a lightweight, TypeScript-first query builder with no code-gen step
and a schema defined in plain TypeScript, keeping the data layer simple and readable
(constitution Principle V) while still giving compile-time-checked queries. It is widely
adopted and actively maintained.

**Alternatives considered**: Prisma — rejected as heavier (generated client, separate
schema DSL, a build step) for a project explicitly scoped as a minimal demo; raw `sql.js`
or the `sqlite3` package with hand-written SQL strings — rejected in favor of Drizzle's
typed query builder, which reduces a common class of bugs with comparable simplicity.

## 5. Queue / sequential processing mechanism

**Decision**: No external queue broker. Each `Search` owns a list of `PropertyListing`
rows; an in-process async function processes them one at a time, updating each row's
`ConditionAssessment` status (`queued` → `processing` → `scored`/`unscored`/`failed`) in
SQLite as it goes, and emits progress events consumed by the SSE stream endpoint.

**Rationale**: The spec only requires strictly sequential, one-at-a-time processing with
visible progress — not distributed workers or retry-at-scale. A DB-status-backed runner
is a well-understood, simple pattern ("job as a database row") that meets this without
adding Redis/BullMQ/other infrastructure a single-instance prototype doesn't need
(constitution Principle IV), while still being async/non-blocking (Principle II).

**Alternatives considered**: BullMQ + Redis — rejected as unnecessary infrastructure for
a single-server prototype; a simple in-memory array with no persistence — rejected
because progress and results must survive a page reload/revisit (spec US3, FR-012/013).

## 6. Progress delivery to the browser

**Decision**: Server-Sent Events (SSE) via a Route Handler that streams
`ReadableStream` chunks as each property finishes analysis.

**Rationale**: One-directional server→client progress push is exactly what SSE is for;
it needs no extra dependency (native `fetch`/`ReadableStream` support in the browser and
Next.js), unlike WebSockets, which would require additional server wiring for a single
one-way feed. Matches constitution Principle I (no unneeded dependency) and Principle II
(non-blocking, streamed results).

**Alternatives considered**: Client polling a status endpoint — rejected as a slightly
worse user experience (visible lag, wasted requests) for no simplicity gain over SSE;
WebSockets — rejected as more machinery than a one-way progress feed needs.

## 7. Admin prompt tuning storage

**Decision**: A `prompt_templates` table in SQLite holding the prompt text used by the
condition-scoring chain, with one row flagged active at a time. The admin page reads and
updates this table directly through a small API route; the chain loads the active
template at the start of each search (not per-property) so a search's results stay
internally consistent even if an admin edits the prompt mid-run.

**Rationale**: Keeps prompt tuning data-driven and persisted (so it survives restarts)
without introducing a separate config/feature-flag service — consistent with the
project's minimal-infrastructure stance.

**Alternatives considered**: Environment-variable-based prompt — rejected, it would
require a redeploy/restart to tune, defeating the point of an admin UI; per-property
live prompt lookup — rejected to avoid a single search having inconsistent scoring
criteria partway through if an admin edits the prompt while it's running.

## 8. Anonymous session identity

**Decision**: A signed, HTTP-only session cookie (a random session ID) set on first
visit, with no login/password flow. All `Search` rows store the owning session ID.

**Rationale**: Matches the spec clarification directly (anonymous session-based history,
no accounts, prototype scope).

**Alternatives considered**: Full auth (email/password or OAuth) — explicitly rejected
during clarification as out of scope for this prototype.

## 9. Testing approach

**Decision**: Vitest for unit tests (Realtor client normalization, chain prompt/schema
wiring, queue state transitions, repository functions) and integration tests (Route
Handlers against an in-memory/temp SQLite file).

**Rationale**: Vitest is fast, TypeScript-native, and the current de facto standard for
Next.js projects, minimizing configuration compared to Jest in an ESM/TS codebase.

**Alternatives considered**: Jest — rejected only because it needs more ESM/TS
configuration for an equivalent setup; both are otherwise reasonable and stable choices.

## 10. Styling

**Decision**: Tailwind CSS as the single utility CSS layer; no component library.

**Rationale**: Satisfies constitution Principle I directly — one lightweight, widely
adopted styling approach, no bundled component kit whose functionality mostly goes
unused in a small demo UI.

**Alternatives considered**: A full component library (MUI, Chakra, Ant Design,
shadcn/ui's Radix-based bundle) — rejected per Principle I; plain hand-written CSS
Modules — a reasonable minimal alternative, but Tailwind was chosen for faster iteration
on a small number of screens without hand-rolling layout primitives.
