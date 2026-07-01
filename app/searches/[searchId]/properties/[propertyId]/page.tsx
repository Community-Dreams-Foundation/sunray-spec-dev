"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import type { PropertyWithAssessment } from "@/lib/db/repository";

export default function PropertyDetailPage() {
  const { searchId, propertyId } = useParams<{ searchId: string; propertyId: string }>();
  const [property, setProperty] = useState<PropertyWithAssessment | null>(null);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    fetch(`/api/searches/${searchId}/properties/${propertyId}`).then(async (response) => {
      if (response.status === 404) {
        setNotFound(true);
        return;
      }
      setProperty(await response.json());
    });
  }, [searchId, propertyId]);

  if (notFound) return <p>That property couldn&apos;t be found in this search.</p>;
  if (!property) return <p className="text-[var(--color-muted)]">Loading…</p>;

  return (
    <div className="space-y-6">
      <Link href={`/searches/${searchId}`} className="text-sm text-[var(--color-muted)]">
        ← Back to results
      </Link>

      <div>
        <h1 className="text-2xl font-semibold">
          {property.addressLine ?? "Address unavailable"}
        </h1>
        <p className="text-[var(--color-muted)]">
          {[property.city, property.state, property.postalCode].filter(Boolean).join(", ")}
        </p>
        <p className="mt-1 text-lg">
          {property.price ? `$${property.price.toLocaleString()}` : "Price unknown"}
          {property.beds ? ` · ${property.beds} bd` : ""}
          {property.baths ? ` · ${property.baths} ba` : ""}
          {property.sqft ? ` · ${property.sqft.toLocaleString()} sqft` : ""}
        </p>
      </div>

      {property.photoUrls.length > 0 && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {property.photoUrls.map((url) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={url} src={url} alt="" className="aspect-video w-full rounded object-cover" />
          ))}
        </div>
      )}

      {property.description && (
        <p className="text-sm text-[var(--color-muted)]">{property.description}</p>
      )}

      <div className="rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
        <h2 className="font-medium">Condition assessment</h2>
        {property.assessment.status === "scored" && (
          <>
            <p className="mt-1 text-3xl font-semibold text-[var(--color-accent)]">
              {property.assessment.score}
              <span className="text-base text-[var(--color-muted)]"> / 100</span>
            </p>
            <p className="mt-2 text-sm">{property.assessment.rationale}</p>
          </>
        )}
        {property.assessment.status === "unscored" && (
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Condition could not be assessed: {property.assessment.unscoredReason}
          </p>
        )}
        {property.assessment.status === "failed" && (
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Analysis failed for this property: {property.assessment.unscoredReason}
          </p>
        )}
        {(property.assessment.status === "queued" || property.assessment.status === "processing") && (
          <p className="mt-2 text-sm text-[var(--color-muted)]">Analysis in progress…</p>
        )}
      </div>

      {property.listUrl && (
        <a href={property.listUrl} target="_blank" rel="noreferrer" className="text-sm text-[var(--color-accent)]">
          View original listing ↗
        </a>
      )}
    </div>
  );
}
