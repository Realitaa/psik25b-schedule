-- Tabel sengaja tidak dibuat ulang: DROP TABLE ikut menghapus blok dan mata kuliah (ON DELETE cascade).
ALTER TABLE `academic_years` RENAME TO `semesters`;--> statement-breakpoint
DROP INDEX `academic_years_unique_idx`;--> statement-breakpoint
ALTER TABLE `semesters` RENAME COLUMN `is_current_active_year` TO `is_active`;--> statement-breakpoint
ALTER TABLE `semesters` ADD `number` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Semester lama diberi nomor 1, 2, 3, ... dari yang paling awal. Genap selalu setelah ganjil.
UPDATE `semesters` SET `number` = (
	SELECT count(*) FROM `semesters` AS `s`
	WHERE `s`.`year_start` * 2 + (`s`.`semester` = 'genap') < `semesters`.`year_start` * 2 + (`semesters`.`semester` = 'genap')
		OR (`s`.`year_start` * 2 + (`s`.`semester` = 'genap') = `semesters`.`year_start` * 2 + (`semesters`.`semester` = 'genap') AND `s`.`id` <= `semesters`.`id`)
);--> statement-breakpoint
ALTER TABLE `semesters` DROP COLUMN `year_start`;--> statement-breakpoint
ALTER TABLE `semesters` DROP COLUMN `year_end`;--> statement-breakpoint
ALTER TABLE `semesters` DROP COLUMN `semester`;--> statement-breakpoint
CREATE UNIQUE INDEX `semesters_number_unique` ON `semesters` (`number`);--> statement-breakpoint
ALTER TABLE `subjects` RENAME COLUMN `academic_year_id` TO `semester_id`;--> statement-breakpoint
ALTER TABLE `blocks` RENAME COLUMN `academic_year_id` TO `semester_id`;
