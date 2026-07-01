import Link from "next/link";

export default function NotFound() {
  return (
    <div className="space-y-3">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-[var(--color-muted)]">
        That page doesn&apos;t exist.{" "}
        <Link href="/" className="text-[var(--color-accent)]">
          Start a new search
        </Link>
        .
      </p>
    </div>
  );
}
