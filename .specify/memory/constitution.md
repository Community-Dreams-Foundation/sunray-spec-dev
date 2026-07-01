<!--
Sync Impact Report
==================
Version change: 1.0.0 → 1.1.0
Rationale: MINOR bump — added a new core principle (V. Clean, Industry-Standard
Code Structure) plus supporting constraints/workflow guidance. No existing
principle was removed or redefined, so this is backward-compatible.

Modified principles: N/A (no renames/redefinitions of I-IV)

Added sections:
- V. Clean, Industry-Standard Code Structure (Educational by Design)
- Technology Constraints: added "Code Organization" bullet
- Development Workflow: added structure/readability review bullet

Removed sections: none

Templates requiring updates:
- .specify/templates/plan-template.md: ✅ compatible as-is (Constitution Check
  gate is generic and reads from this file at plan time; no edits needed)
- .specify/templates/spec-template.md: ✅ compatible as-is (no
  constitution-specific references)
- .specify/templates/tasks-template.md: ✅ compatible as-is (no
  constitution-specific references)
- .specify/templates/commands/*.md: ⚠ N/A — directory does not exist in this
  project; nothing to update

Follow-up TODOs: none
-->

# Realtor LangChain Agent Demo Constitution

## Core Principles

### I. Minimal Dependency Footprint (No Excessive UI Libraries)

The project MUST NOT introduce UI libraries, component kits, or frontend
frameworks unless they provide clear, demonstrable value beyond what a
minimal or native implementation would achieve. Any new UI dependency MUST
be justified in the PR/commit description with the specific capability it
unlocks that hand-rolled markup/CSS or the existing stack cannot reasonably
provide. Prefer a single lightweight rendering approach (plain HTML/CSS/JS or
one small, already-adopted framework) over stacking multiple UI frameworks,
design systems, or component libraries.

**Rationale**: This project exists to demonstrate an idea — an AI agent that
runs asynchronously and surfaces its results — not to ship a polished
production UI. Heavy frontend dependencies add build complexity, bundle
size, and maintenance burden disproportionate to the value they deliver to a
demo.

### II. Asynchronous-First Agent Execution

The AI Agent's core work (task execution, tool calls, external/API requests)
MUST be implemented using non-blocking, asynchronous execution patterns. A
caller MUST be able to submit a request and observe progress or completion
without the interface freezing or blocking on the underlying operation.
Long-running agent operations MUST NOT be implemented as synchronous calls
that block the calling thread/process.

**Rationale**: Demonstrating asynchronous agent behavior is the central
premise of this project; a blocking implementation would fail to prove the
idea it exists to showcase.

### III. Result Visibility

The system MUST surface agent results — including intermediate or streaming
progress where feasible — to the user in a clear, observable way. A result
that is computed but never displayed, or a failure that occurs silently,
MUST be treated as an incomplete feature, not an acceptable edge case.

**Rationale**: The stated purpose of this project is to "display results";
an agent that works but shows nothing does not satisfy that purpose.

### IV. Demonstration-Scope Simplicity (YAGNI)

Because this project demonstrates an idea rather than shipping a production
system, implementation choices MUST favor the simplest approach that proves
the concept. Infrastructure, abstractions, or features not needed to
demonstrate asynchronous agent execution and result display (e.g., full
authentication systems, elaborate state management, multi-theme design
systems) MUST be deferred or omitted rather than built speculatively.

**Rationale**: Keeps effort focused on proving the async-agent idea and
prevents scope creep into concerns the demo does not need.

### V. Clean, Industry-Standard Code Structure (Educational by Design)

The codebase MUST be organized following widely recognized industry
conventions for whatever language/framework is chosen (e.g., clear
separation of concerns, a conventional directory layout, consistent naming,
and single-responsibility modules). Structure, naming, and module
boundaries MUST be deliberate and self-explanatory rather than incidental,
because a secondary goal of this project is for readers to learn correct
design practice by reading the code. Shortcuts that sacrifice structural
clarity for speed (god-files, mixed-responsibility modules, ad hoc naming)
MUST be avoided even though this is a demo — "demonstration scope" (Principle
IV) constrains *what* gets built, not *how cleanly* it is built.

**Rationale**: The project is explicitly intended as a learning artifact for
its readers, not just a working proof of concept; sloppy structure would
undermine that goal even if the demo still functions.

## Technology Constraints

- **Frontend**: No more than one lightweight rendering approach may be in
  use at a time. Adding a second UI library/framework alongside an existing
  one is prohibited unless the existing one is being replaced. Component
  libraries or design systems that exist mainly for visual polish (not
  functional necessity) MUST NOT be added.
- **Agent/Backend**: Agent orchestration and tool-calling code MUST use the
  async I/O primitives native to the chosen language/runtime (e.g., async/await,
  event loops, or message queues) rather than synchronous blocking calls or
  manual thread-blocking workarounds.
- **Code Organization**: The project MUST follow the standard project layout
  and naming conventions idiomatic to its chosen language/framework (e.g.,
  a Python package MUST follow PEP 8 naming and a conventional
  `src`/package layout; a JS/TS project MUST separate agent logic, service
  orchestration, and presentation code into distinct modules/directories).
  Cross-cutting concerns (agent orchestration, external I/O, presentation)
  MUST live in separate modules rather than being interleaved in one file.

## Development Workflow

- Any change that adds a new UI library or frontend dependency MUST include
  a written justification tied to Principle I before it can be merged.
- Any change that introduces a long-running or blocking call on the agent's
  execution path MUST be flagged in review and refactored to an async
  pattern before merge.
- Code review MUST verify that new or changed agent capabilities actually
  surface their results to the user (Principle III) — a working agent with
  no visible output is a review blocker.
- Code review MUST evaluate new/changed code for structural clarity
  (naming, module boundaries, separation of concerns) as a teaching artifact,
  not only for correctness (Principle V) — code that works but is
  disorganized or unconventionally structured is a review blocker.

## Governance

This constitution supersedes ad hoc practices for this project. Amendments
require an explicit edit to this file, an incremented version number per the
semantic versioning policy below, and an updated Sync Impact Report recorded
as a header comment in this file. All feature plans and pull requests MUST
be checked against these principles before merge; unjustified violations
must be resolved, not waived silently.

**Versioning policy**: MAJOR versions mark backward-incompatible principle
removals or redefinitions; MINOR versions mark new principles or materially
expanded guidance; PATCH versions mark clarifications and wording fixes that
do not change meaning.

**Version**: 1.1.0 | **Ratified**: 2026-07-01 | **Last Amended**: 2026-07-01
