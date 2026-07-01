import { db } from "@/lib/db/client";
import { getSearch } from "@/lib/db/repository";
import { getProgressBus } from "@/lib/queue/progressBus";
import type { QueueProgressEvent } from "@/lib/queue/propertyQueue";

function toSseChunk(event: QueueProgressEvent): string {
  return `data: ${JSON.stringify(event)}\n\n`;
}

// Streams propertyQueue progress events (FR-005) so the results page can
// render already-scored properties without waiting for the whole search.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ searchId: string }> },
) {
  const { searchId } = await params;
  const search = getSearch(db, searchId);
  if (!search) {
    return new Response("Search not found", { status: 404 });
  }

  const bus = getProgressBus(searchId);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();

      // The search may already be finished by the time this connects (e.g.
      // a client revisiting a completed search's page) — tell it right away
      // instead of waiting on events that will never fire.
      const current = getSearch(db, searchId);
      if (current && current.status !== "in_progress" && current.status !== "queued") {
        controller.enqueue(encoder.encode(toSseChunk({ type: "search_complete" })));
        controller.close();
        return;
      }

      const onProgress = (event: QueueProgressEvent) => {
        controller.enqueue(encoder.encode(toSseChunk(event)));
        if (event.type === "search_complete") {
          bus.off("progress", onProgress);
          controller.close();
        }
      };
      bus.on("progress", onProgress);
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
    },
  });
}
