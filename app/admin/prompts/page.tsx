"use client";

import { useEffect, useState } from "react";

interface PromptTemplate {
  id: string;
  name: string;
  content: string;
  isActive: boolean;
  updatedAt: string;
}

export default function AdminPromptsPage() {
  const [templates, setTemplates] = useState<PromptTemplate[] | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  async function refresh() {
    const response = await fetch("/api/admin/prompts");
    const data: PromptTemplate[] = await response.json();
    setTemplates(data);
    setDrafts(Object.fromEntries(data.map((t) => [t.id, t.content])));
  }

  useEffect(() => {
    refresh();
  }, []);

  async function saveContent(id: string) {
    setSavingId(id);
    await fetch(`/api/admin/prompts/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ content: drafts[id] }),
    });
    await refresh();
    setSavingId(null);
  }

  async function activate(id: string) {
    await fetch(`/api/admin/prompts/${id}`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ isActive: true }),
    });
    await refresh();
  }

  if (!templates) return <p className="text-[var(--color-muted)]">Loading…</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Analysis prompt</h1>
        <p className="mt-1 text-sm text-[var(--color-muted)]">
          Edits only apply to searches started after you save (FR-016) — anything
          already running or completed keeps the prompt it started with.
        </p>
      </div>

      {templates.map((template) => (
        <div
          key={template.id}
          className="space-y-3 rounded border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-medium">
              {template.name}
              {template.isActive && (
                <span className="ml-2 rounded-full bg-[var(--color-accent)] px-2 py-0.5 text-xs text-black">
                  Active
                </span>
              )}
            </h2>
            {!template.isActive && (
              <button
                onClick={() => activate(template.id)}
                className="text-sm text-[var(--color-accent)]"
              >
                Make active
              </button>
            )}
          </div>
          <textarea
            value={drafts[template.id] ?? ""}
            onChange={(e) =>
              setDrafts((current) => ({ ...current, [template.id]: e.target.value }))
            }
            rows={8}
            className="w-full rounded border border-[var(--color-border)] bg-[var(--color-bg)] p-3 text-sm"
          />
          <button
            onClick={() => saveContent(template.id)}
            disabled={savingId === template.id}
            className="rounded bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-black disabled:opacity-50"
          >
            {savingId === template.id ? "Saving…" : "Save changes"}
          </button>
        </div>
      ))}
    </div>
  );
}
