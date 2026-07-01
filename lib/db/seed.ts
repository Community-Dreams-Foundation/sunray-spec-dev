import { db } from "./client";
import { getActivePromptTemplate, createPromptTemplate } from "./repository";

// Kept in sync with the fallback in lib/langchain/prompts.ts (research.md §7):
// this seed just needs *a* reasonable starting prompt to exist on first run.
const DEFAULT_PROMPT_TEMPLATE = `You are a real-estate condition inspector. Given a
property's listing description and photos, assess its physical condition.

Score from 0 to 100, where 0 is pristine/move-in-ready and 100 is the most
distressed condition possible (major structural damage, uninhabitable, heavy
deferred maintenance). Weigh visible damage in photos (roof, siding, windows,
foundation) and any condition-relevant language in the description (e.g.
"as-is", "fixer-upper", "TLC needed", "storm damage").

If there are no usable photos and no description text, do not guess — report
that the property cannot be assessed and why.`;

if (!getActivePromptTemplate(db)) {
  createPromptTemplate(db, {
    name: "Default condition-scoring prompt",
    content: DEFAULT_PROMPT_TEMPLATE,
  });
  console.log("Seeded default active prompt template.");
} else {
  console.log("An active prompt template already exists; nothing to seed.");
}
