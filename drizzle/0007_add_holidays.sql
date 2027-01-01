CREATE TABLE `holidays` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`date` text NOT NULL,
	`name` text NOT NULL,
	`type` text DEFAULT 'holiday' NOT NULL,
	`source` text,
	`author_id` integer REFERENCES `users`(`id`) ON DELETE set null,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `holidays_date_idx` ON `holidays` (`date`);
--> statement-breakpoint
CREATE TABLE `holiday_syncs` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`year` integer NOT NULL,
	`source` text NOT NULL,
	`changes` integer DEFAULT 0 NOT NULL,
	`author_id` integer REFERENCES `users`(`id`) ON DELETE set null,
	`synced_at` text NOT NULL
);
