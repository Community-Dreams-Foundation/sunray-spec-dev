# Property Condition Scoring

A small Next.js app that searches Realtor.com listings for a location, runs each
listing through a LangChain-based agent to assess its physical condition from its
photos and description, and ranks results worst-condition-first — built to demonstrate
an AI agent that works asynchronously and surfaces its results, not to be a production
real-estate product. See `specs/001-property-condition-scoring/` for the full spec,
plan, and task breakdown this was built from.

## Requirements

- Node.js 20+ with a C++ toolchain available (`better-sqlite3` compiles a native
  addon on install — see **Troubleshooting** below if that fails)
- An API key for a vision-capable chat model (OpenAI by default)

## Setup

```bash
npm install
cp .env.example .env        # set OPENAI_API_KEY (and MODEL_PROVIDER/MODEL_NAME if you want to change the default)
npm run db:migrate          # creates data/app.db from lib/db/schema.ts
npm run db:seed             # seeds a default active PromptTemplate row
npm run dev
```

Then open http://localhost:3000.

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Start the app in development mode |
| `npm run build` / `npm start` | Production build / serve |
| `npm run db:generate` | Regenerate SQL migrations from `lib/db/schema.ts` after a schema change |
| `npm run db:migrate` | Apply migrations to `data/app.db` |
| `npm run db:seed` | Seed a default prompt template if none is active |
| `npm test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## How it's organized

- `app/` — pages and API route handlers (Next.js App Router)
- `lib/realtor/` — the Realtor.com GraphQL client
- `lib/langchain/` — model provider registry, the condition-scoring chain, and prompt loading
- `lib/queue/` — the bounded-concurrency queue that analyzes a search's properties and the in-process event bus that feeds the SSE progress stream
- `lib/db/` — Drizzle schema, SQLite client, and repository (query) functions
- `tests/unit/` — tests for pure logic and DB-backed modules in isolation
- `tests/integration/` — tests that exercise route handlers end-to-end against a temp SQLite file

There's no login or per-user scoping anywhere — search history is a single shared list,
by design (see the feature spec's Clarifications section).

## Troubleshooting

**`better-sqlite3` fails with a `NODE_MODULE_VERSION` mismatch** — this happens if the
`npm` on your `PATH` belongs to a different Node install than the `node` you're running
the app with. Rebuild the addon against the Node you actually run:

```bash
npm rebuild better-sqlite3 --build-from-source --nodedir="$(dirname "$(dirname "$(which node)")")"
```

**`npm install` fails trying to compile `better-sqlite3`** — you need a C++ compiler
and `make` installed (e.g. `sudo dnf install gcc-c++ make python3` on Fedora, or
`sudo apt install build-essential python3` on Debian/Ubuntu).

## Known limitations (by design, for a prototype)

- Single SQLite file ⇒ single server instance/writer — not built to scale horizontally
- No authentication — anyone with access to the app can see and run searches
- `npm audit` reports a couple of moderate advisories in `esbuild`/`postcss`, both
  transitive dev-time dependencies of `drizzle-kit`/`next` — fixing them via
  `npm audit fix --force` would downgrade those packages significantly, so they're
  left as-is; neither affects the running production app.
