import type { BaseChatModel } from "@langchain/core/language_models/chat_models";
import type { DbHandle } from "../db/client";
import * as repo from "../db/repository";
import { analyzeProperty } from "../langchain/propertyConditionChain";

export type WorkerResult<R> = { ok: true; value: R } | { ok: false; error: unknown };

/**
 * Runs `worker` over `items` with at most `concurrency` running at once.
 * Each item is independent (spec FR-003) — one item throwing never stops or
 * skips the others; its failure is reported back via the result, not thrown.
 */
export async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>,
): Promise<WorkerResult<R>[]> {
  const results: WorkerResult<R>[] = new Array(items.length);
  let nextIndex = 0;

  async function runNext(): Promise<void> {
    const index = nextIndex++;
    if (index >= items.length) return;
    try {
      const value = await worker(items[index] as T);
      results[index] = { ok: true, value };
    } catch (error) {
      results[index] = { ok: false, error };
    }
    return runNext();
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, runNext);
  await Promise.all(workers);
  return results;
}

export type QueueProgressEvent =
  | { type: "property_scored"; propertyListingId: string }
  | { type: "property_unscored"; propertyListingId: string }
  | { type: "property_failed"; propertyListingId: string }
  | { type: "search_complete" };

export interface RunSearchQueueOptions {
  concurrency?: number;
  onProgress?: (event: QueueProgressEvent) => void;
}

const DEFAULT_CONCURRENCY = Number(process.env.QUEUE_CONCURRENCY ?? 4);

/**
 * Analyzes every property in a search with bounded concurrency (research.md
 * §5) and persists each result as it completes, so already-scored properties
 * are visible before the whole batch finishes (spec FR-005).
 */
export async function runSearchQueue(
  db: DbHandle,
  model: BaseChatModel,
  searchId: string,
  promptTemplateId: string,
  promptContent: string,
  options?: RunSearchQueueOptions,
): Promise<void> {
  const listings = repo.listPropertyListingsForSearch(db, searchId);
  repo.updateSearchStatus(db, searchId, "in_progress", {
    totalProperties: listings.length,
  });

  await runWithConcurrency(
    listings,
    options?.concurrency ?? DEFAULT_CONCURRENCY,
    async (listing) => {
      repo.createConditionAssessment(db, listing.id, promptTemplateId);
      repo.startConditionAssessment(db, listing.id);

      try {
        const result = await analyzeProperty(model, promptContent, {
          description: listing.description,
          photoUrls: (listing.photoUrls as string[]) ?? [],
        });

        if (result.unscored) {
          repo.markConditionAssessmentUnscored(db, listing.id, result.reason);
          options?.onProgress?.({
            type: "property_unscored",
            propertyListingId: listing.id,
          });
        } else {
          repo.completeConditionAssessment(db, listing.id, {
            score: result.score,
            rationale: result.rationale,
          });
          options?.onProgress?.({
            type: "property_scored",
            propertyListingId: listing.id,
          });
        }
      } catch (error) {
        repo.markConditionAssessmentFailed(
          db,
          listing.id,
          error instanceof Error ? error.message : "Analysis failed",
        );
        options?.onProgress?.({
          type: "property_failed",
          propertyListingId: listing.id,
        });
      }

      repo.incrementSearchCompletedCount(db, searchId);
    },
  );

  options?.onProgress?.({ type: "search_complete" });
}
