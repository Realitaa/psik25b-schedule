-- Model blok. Semua tanggal YYYY-MM-DD memakai WIB (+7 jam).
CREATE TABLE `blocks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`academic_year_id` integer NOT NULL REFERENCES `academic_years`(`id`) ON DELETE cascade,
	`name` text NOT NULL,
	`start_date` text,
	`end_date` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE `subject_periods` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`subject_id` integer NOT NULL REFERENCES `subjects`(`id`) ON DELETE cascade,
	`block_id` integer REFERENCES `blocks`(`id`) ON DELETE restrict,
	`start_date` text,
	`end_date` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `subject_periods_unique_idx` ON `subject_periods` (`subject_id`, `block_id`);
--> statement-breakpoint
ALTER TABLE `schedules` ADD `period_id` integer REFERENCES `subject_periods`(`id`) ON DELETE cascade;
--> statement-breakpoint
ALTER TABLE `schedules` ADD `valid_from` text;
--> statement-breakpoint
ALTER TABLE `schedules` ADD `valid_until` text;
--> statement-breakpoint
CREATE TABLE `schedule_changes` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`subject_id` integer NOT NULL REFERENCES `subjects`(`id`) ON DELETE cascade,
	`schedule_id` integer REFERENCES `schedules`(`id`) ON DELETE cascade,
	`kind` text NOT NULL,
	`original_date` text,
	`new_date` text,
	`time_start` text,
	`time_end` text,
	`is_online` integer DEFAULT false NOT NULL,
	`building` text,
	`floor` text,
	`room` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE UNIQUE INDEX `schedule_changes_unique_idx` ON `schedule_changes` (`schedule_id`, `original_date`);
--> statement-breakpoint
INSERT INTO `blocks` (`academic_year_id`, `name`) SELECT `id`, 'Blok 1' FROM `academic_years`;
--> statement-breakpoint
INSERT INTO `blocks` (`academic_year_id`, `name`) SELECT `id`, 'Blok 2' FROM `academic_years`;
--> statement-breakpoint
-- Jadwal lama berlaku sepanjang semester sampai pengurus memilih bloknya
INSERT INTO `subject_periods` (`subject_id`, `end_date`)
SELECT
	`subject_id`,
	CASE WHEN SUM(`status` <> 'ended') = 0 THEN date('now', '+7 hours', '-1 day') END
FROM `schedules`
WHERE `type` = 'regular'
GROUP BY `subject_id`;
--> statement-breakpoint
UPDATE `schedules`
SET
	`period_id` = (SELECT sp.`id` FROM `subject_periods` sp WHERE sp.`subject_id` = `schedules`.`subject_id`),
	`valid_until` = CASE WHEN `status` = 'ended' THEN date('now', '+7 hours', '-1 day') END
WHERE `type` = 'regular';
--> statement-breakpoint
-- Jadwal pindahan dicocokkan dengan pertemuan asli di minggu yang sama. Dilewati bila saat
-- pemindahan dibuat masih ada pertemuan lain yang lebih dulu, karena itu yang mungkin dimaksud.
INSERT OR IGNORE INTO `schedule_changes` (`subject_id`, `schedule_id`, `kind`, `original_date`, `new_date`, `time_start`, `time_end`, `is_online`, `building`, `floor`, `room`, `created_at`)
SELECT `subject_id`, `parent_id`, 'moved', `original_date`, `new_date`, `time_start`, `time_end`, `is_online`, `building`, `floor`, `room`, `created_at`
FROM (
	SELECT
		s.*,
		p.`id` AS `parent_id`,
		date(s.`end_date`, '+7 hours') AS `new_date`,
		date(s.`end_date`, '+7 hours', '-6 days', 'weekday 1', '+' || (CASE p.`day` WHEN 'Senin' THEN 0 WHEN 'Selasa' THEN 1 WHEN 'Rabu' THEN 2 WHEN 'Kamis' THEN 3 WHEN 'Jumat' THEN 4 WHEN 'Sabtu' THEN 5 ELSE 6 END) || ' days') AS `original_date`
	FROM `schedules` s
	INNER JOIN `schedules` p ON p.`id` = s.`parent_schedule_id` AND p.`type` = 'regular'
	WHERE s.`type` = 'temporary_move' AND s.`status` = 'active' AND s.`end_date` IS NOT NULL
)
WHERE date(`created_at`, '+7 hours') > date(`original_date`, '-7 days');
--> statement-breakpoint
-- Sisanya menjadi kuliah tambahan
INSERT INTO `schedule_changes` (`subject_id`, `kind`, `new_date`, `time_start`, `time_end`, `is_online`, `building`, `floor`, `room`, `created_at`)
SELECT s.`subject_id`, 'extra', date(s.`end_date`, '+7 hours'), s.`time_start`, s.`time_end`, s.`is_online`, s.`building`, s.`floor`, s.`room`, s.`created_at`
FROM `schedules` s
WHERE s.`type` IN ('temporary_move', 'one_off') AND s.`status` = 'active' AND s.`end_date` IS NOT NULL
	AND NOT EXISTS (
		SELECT 1 FROM `schedule_changes` c
		WHERE c.`schedule_id` = s.`parent_schedule_id`
			AND c.`new_date` = date(s.`end_date`, '+7 hours')
			AND c.`time_start` = s.`time_start`
	);
--> statement-breakpoint
INSERT OR IGNORE INTO `schedule_changes` (`subject_id`, `schedule_id`, `kind`, `original_date`)
SELECT `subject_id`, `id`, 'cancelled', date(`skipped_until`, '+7 hours')
FROM `schedules`
WHERE `type` = 'regular' AND `status` = 'skipped' AND `skipped_until` IS NOT NULL;
--> statement-breakpoint
CREATE TABLE `__new_events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`subject_id` integer NOT NULL REFERENCES `subjects`(`id`) ON DELETE cascade,
	`schedule_id` integer REFERENCES `schedules`(`id`) ON DELETE set null,
	`kind` text DEFAULT 'info' NOT NULL,
	`author_id` integer REFERENCES `users`(`id`) ON DELETE set null,
	`preset_id` integer REFERENCES `event_presets`(`id`) ON DELETE set null,
	`title` text NOT NULL,
	`description` text,
	`type` text,
	`color` text,
	`icon` text,
	`end_date` text,
	`event_date` text,
	`time_start` text,
	`time_end` text,
	`place` text,
	`created_at` text DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
INSERT INTO `__new_events` (`id`, `subject_id`, `schedule_id`, `kind`, `author_id`, `preset_id`, `title`, `description`, `type`, `color`, `icon`, `end_date`, `event_date`, `created_at`)
SELECT
	e.`id`,
	s.`subject_id`,
	e.`schedule_id`,
	CASE
		WHEN lower(e.`type`) LIKE '%tugas%' THEN 'task'
		WHEN e.`type` IS NULL OR lower(e.`type`) LIKE '%info%' OR lower(e.`type`) LIKE '%pengumuman%' OR e.`end_date` IS NULL THEN 'info'
		ELSE 'event'
	END,
	e.`author_id`,
	e.`preset_id`,
	e.`title`,
	e.`description`,
	e.`type`,
	e.`color`,
	e.`icon`,
	e.`end_date`,
	CASE WHEN lower(e.`type`) NOT LIKE '%tugas%' AND lower(e.`type`) NOT LIKE '%info%' AND lower(e.`type`) NOT LIKE '%pengumuman%' THEN date(e.`end_date`, '+7 hours') END,
	e.`created_at`
FROM `events` e
INNER JOIN `schedules` s ON s.`id` = e.`schedule_id`;
--> statement-breakpoint
DROP TABLE `events`;
--> statement-breakpoint
ALTER TABLE `__new_events` RENAME TO `events`;
