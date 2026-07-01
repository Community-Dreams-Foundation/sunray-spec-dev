import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { listPromptTemplates } from "@/lib/db/repository";

// Lists prompt templates for the admin UI (spec FR-015, User Story 4).
export async function GET() {
  return NextResponse.json(listPromptTemplates(db));
}
