import { EventEmitter } from "node:events";
import type { QueueProgressEvent } from "./propertyQueue";

/**
 * One event bus per in-flight search, so the SSE route (a separate request)
 * can observe progress emitted by the queue runner's fire-and-forget async
 * work kicked off from the search-creation request. Single-process only —
 * fine for this prototype's single-server-instance scope (plan.md).
 */
const buses = new Map<string, EventEmitter>();

export function getProgressBus(searchId: string): EventEmitter {
  let bus = buses.get(searchId);
  if (!bus) {
    bus = new EventEmitter();
    buses.set(searchId, bus);
  }
  return bus;
}

export function emitProgress(searchId: string, event: QueueProgressEvent): void {
  getProgressBus(searchId).emit("progress", event);
  if (event.type === "search_complete") {
    // Give any already-subscribed listeners a tick to receive the event
    // before the bus is torn down.
    setTimeout(() => buses.delete(searchId), 0);
  }
}
