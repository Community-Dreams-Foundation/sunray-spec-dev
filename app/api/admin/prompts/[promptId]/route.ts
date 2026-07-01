import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import {
  activatePromptTemplate,
  listPromptTemplates,
  updatePromptTemplateContent,
} from "@/lib/db/repository";

// Edits a prompt template's content and/or activates it (spec FR-015).
// Activating deactivates every other template; editing never touches a
// search already in progress, since the queue captured the prompt content
// by value at the start of that search (spec FR-016, research.md §7).
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ promptId: string }> },
) {
  const { promptId } = await params;
  const existing = listPromptTemplates(db).find((t) => t.id === promptId);
  if (!existing) {
    return NextResponse.json({ error: "Prompt template not found" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));

  if (typeof body.content === "string") {
    updatePromptTemplateContent(db, promptId, body.content);
  }
  if (body.isActive === true) {
    activatePromptTemplate(db, promptId);
  }

  const updated = listPromptTemplates(db).find((t) => t.id === promptId);
  return NextResponse.json(updated);
}
