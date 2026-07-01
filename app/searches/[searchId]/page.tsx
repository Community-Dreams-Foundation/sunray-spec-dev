"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { PropertyWithAssessment } from "@/lib/db/repository";

interface SearchWithResults {
  id: string;
  location: string;
  status: "queued" | "in_progress" | "complete" | "failed";
  failureReason: string | null;
  totalProperties: number;
  completedCount: number;
  properties: PropertyWithAssessment[];
}

export default function SearchResultsPage() {
  const { searchId } = useParams<{ searchId: string }>();
  const [search, setSearch] = useState<SearchWithResults | null>(null);
  const [notFound, setNotFound] = useState(false);

  const refresh = useCallback(async () => {
    const response = await fetch(`/api/searches/${searchId}`);
    if (response.status === 404) {
      setNotFound(true);
      return;
    }
    setSearch(await response.json());
  }, [searchId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const source = new EventSource(`/api/searches/${searchId}/stream`);
    source.onmessage = (event) => {
      const payload = JSON.parse(event.data);
      refresh();
      if (payload.type === "search_complete") {
        source.close();
      }
    };
    source.onerror = () => source.close();
    return () => source.close();
  }, [searchId, refresh]);

  if (notFound) {
    return <p>That search doesn&apos;t exist.</p>;
  }

  if (!search) {
    return <p className="text-[var(--color-muted)]">Loading…</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">{search.location}</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          {search.status === "in_progress" || search.status === "queued"
            ? `Analyzing… ${search.completedCount} / ${search.totalProperties} properties scored`
            : search.status === "failed"
              ? null
              : `${search.totalProperties} properties found`}
        </p>
      </div>

      {search.status === "failed" && (
        <p className="rounded border border-red-800 bg-red-950/40 px-4 py-3 text-red-300">
          This search couldn&apos;t be completed: {search.failureReason ?? "unknown error"}.
        </p>
      )}

      {search.status !== "failed" && search.totalProperties === 0 && (
        <p className="text-[var(--color-muted)]">No properties matched this search.</p>
      )}

      <ul className="space-y-3">
        {search.properties.map((property) => (
          <li
            key={property.id}
            className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
          >
            <Link
              href={`/searches/${searchId}/properties/${property.id}`}
              className="flex items-center justify-between gap-4"
            >
              <div>
                <p className="font-medium">
                  {property.addressLine ?? "Address unavailable"}
                  {property.city ? `, ${property.city}` : ""}
                </p>
                <p className="text-sm text-[var(--color-muted)]">
                  {property.price ? `$${property.price.toLocaleString()}` : "Price unknown"}
                  {property.beds ? ` · ${property.beds} bd` : ""}
                  {property.baths ? ` · ${property.baths} ba` : ""}
                </p>
              </div>
              <ScoreBadge assessment={property.assessment} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ScoreBadge({
  assessment,
}: {
  assessment: PropertyWithAssessment["assessment"];
}) {
  if (assessment.status === "scored") {
    return (
      <span className="rounded-full bg-[var(--color-accent)] px-3 py-1 text-sm font-semibold text-black">
        {assessment.score}
      </span>
    );
  }
  if (assessment.status === "unscored" || assessment.status === "failed") {
    return (
      <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-sm text-[var(--color-muted)]">
        Unscored
      </span>
    );
  }
  return (
    <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-sm text-[var(--color-muted)]">
      Analyzing…
    </span>
  );
}
