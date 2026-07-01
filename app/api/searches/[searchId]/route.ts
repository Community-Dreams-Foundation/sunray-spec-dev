import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { getSearchWithResults } from "@/lib/db/repository";

// Returns a search plus its ranked result set (FR-006/FR-007): worst
// condition (highest score) first, unscored properties after all scored ones.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ searchId: string }> },
) {
  const { searchId } = await params;
  const result = getSearchWithResults(db, searchId);
  if (!result) {
    return NextResponse.json({ error: "Search not found" }, { status: 404 });
  }
  return NextResponse.json(result);
}
