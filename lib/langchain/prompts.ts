import type { DbHandle } from "../db/client";
import { getActivePromptTemplate } from "../db/repository";

/**
 * Loads the prompt template active at this moment. Callers (the queue
 * runner) MUST call this once per search, at the start, and reuse that same
 * result for every property in the search — not re-check per property — so
 * an admin edit mid-search never changes an in-flight search's results
 * (spec FR-016).
 *
 * Every `ConditionAssessment` row references a `promptTemplateId`, so an
 * absent active template is an operational error (the seed script didn't
 * run) rather than something to silently paper over.
 */
export function loadActivePromptTemplate(db: DbHandle): {
  id: string;
  content: string;
} {
  const active = getActivePromptTemplate(db);
  if (!active) {
    throw new Error(
      "No active prompt template found — run `npm run db:seed` before starting searches.",
    );
  }
  return { id: active.id, content: active.content };
}
