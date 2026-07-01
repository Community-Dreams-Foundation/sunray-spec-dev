"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

interface SearchSummary {
  id: string;
  location: string;
  status: "queued" | "in_progress" | "complete" | "failed";
  totalProperties: number;
  completedCount: number;
  createdAt: string;
}

export default function SearchHistoryPage() {
  const [searches, setSearches] = useState<SearchSummary[] | null>(null);

  useEffect(() => {
    fetch("/api/searches").then(async (r) => setSearches(await r.json()));
  }, []);

  if (!searches) return <p className="text-[var(--color-muted)]">Loading…</p>;

  if (searches.length === 0) {
    return <p className="text-[var(--color-muted)]">No searches yet — run one from the Search page.</p>;
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Search history</h1>
      <ul className="space-y-2">
        {searches.map((search) => (
          <li key={search.id}>
            <Link
              href={`/searches/${search.id}`}
              className="flex items-center justify-between rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3"
            >
              <div>
                <p className="font-medium">{search.location}</p>
                <p className="text-sm text-[var(--color-muted)]">
                  {new Date(search.createdAt).toLocaleString()} · {search.status}
                </p>
              </div>
              <span className="text-sm text-[var(--color-muted)]">
                {search.completedCount} / {search.totalProperties}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
