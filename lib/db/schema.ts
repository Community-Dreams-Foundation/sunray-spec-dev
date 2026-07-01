import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";

export const searches = sqliteTable("searches", {
  id: text("id").primaryKey(),
  location: text("location").notNull(),
  filters: text("filters", { mode: "json" }).notNull(),
  status: text("status", {
    enum: ["queued", "in_progress", "complete", "failed"],
  })
    .notNull()
    .default("queued"),
  failureReason: text("failure_reason"),
  totalProperties: integer("total_properties").notNull().default(0),
  completedCount: integer("completed_count").notNull().default(0),
  createdAt: text("created_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});

export const propertyListings = sqliteTable("property_listings", {
  id: text("id").primaryKey(),
  searchId: text("search_id")
    .notNull()
    .references(() => searches.id),
  realtorPropertyId: text("realtor_property_id").notNull(),
  realtorListingId: text("realtor_listing_id"),
  addressLine: text("address_line"),
  city: text("city"),
  state: text("state"),
  postalCode: text("postal_code"),
  price: integer("price"),
  beds: integer("beds"),
  baths: integer("baths"),
  sqft: integer("sqft"),
  lotSqft: integer("lot_sqft"),
  yearBuilt: integer("year_built"),
  propertyType: text("property_type"),
  primaryPhotoUrl: text("primary_photo_url"),
  photoUrls: text("photo_urls", { mode: "json" }).notNull().default("[]"),
  description: text("description"),
  listUrl: text("list_url"),
});

export const conditionAssessments = sqliteTable("condition_assessments", {
  id: text("id").primaryKey(),
  propertyListingId: text("property_listing_id")
    .notNull()
    .unique()
    .references(() => propertyListings.id),
  promptTemplateId: text("prompt_template_id")
    .notNull()
    .references(() => promptTemplates.id),
  modelIdentifier: text("model_identifier"),
  status: text("status", {
    enum: ["queued", "processing", "scored", "unscored", "failed"],
  })
    .notNull()
    .default("queued"),
  score: integer("score"),
  rationale: text("rationale"),
  unscoredReason: text("unscored_reason"),
  startedAt: text("started_at"),
  completedAt: text("completed_at"),
});

export const promptTemplates = sqliteTable("prompt_templates", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  content: text("content").notNull(),
  isActive: integer("is_active", { mode: "boolean" }).notNull().default(false),
  updatedAt: text("updated_at")
    .notNull()
    .default(sql`(current_timestamp)`),
});
