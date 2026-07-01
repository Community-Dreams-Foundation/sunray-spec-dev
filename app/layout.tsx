import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Property Condition Scoring",
  description: "Find and rank distressed properties by AI-assessed condition.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">
        <header className="border-b border-[var(--color-border)]">
          <nav className="mx-auto flex max-w-4xl items-center gap-6 px-4 py-3 text-sm">
            <Link href="/" className="font-semibold text-[var(--color-text)]">
              Property Condition Scoring
            </Link>
            <Link href="/" className="text-[var(--color-muted)] hover:text-[var(--color-text)]">
              Search
            </Link>
            <Link
              href="/searches"
              className="text-[var(--color-muted)] hover:text-[var(--color-text)]"
            >
              History
            </Link>
            <Link
              href="/admin/prompts"
              className="text-[var(--color-muted)] hover:text-[var(--color-text)]"
            >
              Admin
            </Link>
          </nav>
        </header>
        <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
