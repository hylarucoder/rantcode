CREATE TABLE `session_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`session_task_id` text NOT NULL,
	`runner_snapshot` text NOT NULL,
	`context_id` text,
	`status` text NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	FOREIGN KEY (`session_task_id`) REFERENCES `session_tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `session_runs_task_idx` ON `session_runs` (`session_task_id`);--> statement-breakpoint
CREATE TABLE `session_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`source` text NOT NULL,
	`source_ref` text,
	`default_agent_id` text,
	`default_runner_id` text,
	`vault_id` text NOT NULL,
	`working_dir` text,
	`queue_policy` text DEFAULT 'queue' NOT NULL,
	`priority` integer,
	`queue_job_id` text,
	`enqueued_at` integer,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	`context_id` text,
	`archived` integer DEFAULT false,
	`tags` text
);
--> statement-breakpoint
CREATE INDEX `session_tasks_vault_idx` ON `session_tasks` (`vault_id`);--> statement-breakpoint
CREATE INDEX `session_tasks_status_idx` ON `session_tasks` (`status`);--> statement-breakpoint
CREATE TABLE `session_turns` (
	`id` text PRIMARY KEY NOT NULL,
	`session_task_id` text NOT NULL,
	`session_run_id` text NOT NULL,
	`index` integer NOT NULL,
	`input` text NOT NULL,
	`output` text NOT NULL,
	`trace_id` text NOT NULL,
	`status` text NOT NULL,
	`created_at` integer NOT NULL,
	`started_at` integer,
	`finished_at` integer,
	`error` text,
	FOREIGN KEY (`session_task_id`) REFERENCES `session_tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`session_run_id`) REFERENCES `session_runs`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `session_turns_task_idx` ON `session_turns` (`session_task_id`);--> statement-breakpoint
CREATE INDEX `session_turns_run_idx` ON `session_turns` (`session_run_id`);--> statement-breakpoint
CREATE INDEX `session_turns_trace_idx` ON `session_turns` (`trace_id`);--> statement-breakpoint
DROP INDEX `sessions_project_idx`;--> statement-breakpoint
CREATE INDEX `sessions_vault_idx` ON `sessions` (`project_id`);