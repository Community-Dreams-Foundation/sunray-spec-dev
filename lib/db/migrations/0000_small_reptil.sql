CREATE TABLE `condition_assessments` (
	`id` text PRIMARY KEY NOT NULL,
	`property_listing_id` text NOT NULL,
	`prompt_template_id` text NOT NULL,
	`model_identifier` text,
	`status` text DEFAULT 'queued' NOT NULL,
	`score` integer,
	`rationale` text,
	`unscored_reason` text,
	`started_at` text,
	`completed_at` text,
	FOREIGN KEY (`property_listing_id`) REFERENCES `property_listings`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`prompt_template_id`) REFERENCES `prompt_templates`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `condition_assessments_property_listing_id_unique` ON `condition_assessments` (`property_listing_id`);--> statement-breakpoint
CREATE TABLE `prompt_templates` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`content` text NOT NULL,
	`is_active` integer DEFAULT false NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL
);
--> statement-breakpoint
CREATE TABLE `property_listings` (
	`id` text PRIMARY KEY NOT NULL,
	`search_id` text NOT NULL,
	`realtor_property_id` text NOT NULL,
	`realtor_listing_id` text,
	`address_line` text,
	`city` text,
	`state` text,
	`postal_code` text,
	`price` integer,
	`beds` integer,
	`baths` integer,
	`sqft` integer,
	`lot_sqft` integer,
	`year_built` integer,
	`property_type` text,
	`primary_photo_url` text,
	`photo_urls` text DEFAULT '[]' NOT NULL,
	`description` text,
	`list_url` text,
	FOREIGN KEY (`search_id`) REFERENCES `searches`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `searches` (
	`id` text PRIMARY KEY NOT NULL,
	`location` text NOT NULL,
	`filters` text NOT NULL,
	`status` text DEFAULT 'queued' NOT NULL,
	`failure_reason` text,
	`total_properties` integer DEFAULT 0 NOT NULL,
	`completed_count` integer DEFAULT 0 NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL
);
