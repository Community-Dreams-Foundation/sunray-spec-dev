"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const PROPERTY_TYPES = ["house", "condo", "townhome", "multi_family", "mobile", "land", "farm"];

export default function SearchPage() {
  const router = useRouter();
  const [location, setLocation] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minBeds, setMinBeds] = useState("");
  const [minBaths, setMinBaths] = useState("");
  const [propertyTypes, setPropertyTypes] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function toggleType(type: string) {
    setPropertyTypes((current) =>
      current.includes(type) ? current.filter((t) => t !== type) : [...current, type],
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const response = await fetch("/api/searches", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          location,
          minPrice: minPrice ? Number(minPrice) : undefined,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          minBeds: minBeds ? Number(minBeds) : undefined,
          minBaths: minBaths ? Number(minBaths) : undefined,
          propertyTypes: propertyTypes.length ? propertyTypes : undefined,
        }),
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        setError(body.error ? JSON.stringify(body.error) : "Could not start search.");
        setSubmitting(false);
        return;
      }
      const { searchId } = await response.json();
      router.push(`/searches/${searchId}`);
    } catch {
      setError("Could not reach the server. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Find distressed properties</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Search a location; each listing is analyzed for condition — the worse it looks,
          the higher it ranks.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium" htmlFor="location">
            Location <span className="text-[var(--color-accent)]">*</span>
          </label>
          <input
            id="location"
            required
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            placeholder="City, State or ZIP"
            className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
          />
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <label className="block text-sm font-medium" htmlFor="minPrice">Min price</label>
            <input
              id="minPrice"
              type="number"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="maxPrice">Max price</label>
            <input
              id="maxPrice"
              type="number"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="minBeds">Min beds</label>
            <input
              id="minBeds"
              type="number"
              value={minBeds}
              onChange={(e) => setMinBeds(e.target.value)}
              className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium" htmlFor="minBaths">Min baths</label>
            <input
              id="minBaths"
              type="number"
              value={minBaths}
              onChange={(e) => setMinBaths(e.target.value)}
              className="mt-1 w-full rounded border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2"
            />
          </div>
        </div>

        <div>
          <span className="block text-sm font-medium">Property type</span>
          <div className="mt-1 flex flex-wrap gap-2">
            {PROPERTY_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => toggleType(type)}
                className={`rounded border px-3 py-1 text-sm ${
                  propertyTypes.includes(type)
                    ? "border-[var(--color-accent)] text-[var(--color-accent)]"
                    : "border-[var(--color-border)] text-[var(--color-muted)]"
                }`}
              >
                {type.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-400">{error}</p>}

        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-[var(--color-accent)] px-4 py-2 font-medium text-black disabled:opacity-50"
        >
          {submitting ? "Starting search…" : "Search"}
        </button>
      </form>
    </div>
  );
}
