import { NextResponse } from "next/server";
import { db } from "@/lib/db/client";
import { getPropertyWithAssessment } from "@/lib/db/repository";

// Returns one property's listing detail and condition assessment (FR-008),
// including its unscored reason when it couldn't be scored (FR-009).
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ searchId: string; propertyId: string }> },
) {
  const { searchId, propertyId } = await params;
  const property = getPropertyWithAssessment(db, searchId, propertyId);
  if (!property) {
    return NextResponse.json({ error: "Property not found" }, { status: 404 });
  }
  return NextResponse.json(property);
}
