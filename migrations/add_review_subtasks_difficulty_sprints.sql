-- Migration: Add review status, sub-tasks, difficulty, sprints
-- Date: 2026-03-31

-- 1. Add 'review' to tasks status ENUM (between in_progress and done)
ALTER TABLE `tasks` 
  MODIFY COLUMN `status` enum('wishlist','todo','in_progress','review','done') NOT NULL DEFAULT 'todo';

-- 2. Add parent_task_id for sub-tasks support
ALTER TABLE `tasks`
  ADD COLUMN `parent_task_id` char(36) DEFAULT NULL AFTER `completion_notes`,
  ADD KEY `idx_tasks_parent_task_id` (`parent_task_id`),
  ADD CONSTRAINT `fk_tasks_parent_task` FOREIGN KEY (`parent_task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- 3. Add difficulty level to tasks
ALTER TABLE `tasks`
  ADD COLUMN `difficulty` enum('easy','medium','hard','expert') DEFAULT 'medium' AFTER `importance`;

-- 4. Create sprints table
CREATE TABLE IF NOT EXISTS `sprints` (
  `id` char(36) NOT NULL,
  `project_id` char(36) NOT NULL,
  `name` varchar(255) NOT NULL,
  `goal` text DEFAULT NULL,
  `status` enum('planning','active','completed','cancelled') NOT NULL DEFAULT 'planning',
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `created_by` char(36) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  PRIMARY KEY (`id`),
  KEY `idx_sprints_project_id` (`project_id`),
  KEY `idx_sprints_status` (`status`),
  KEY `idx_sprints_dates` (`start_date`, `end_date`),
  CONSTRAINT `fk_sprints_project` FOREIGN KEY (`project_id`) REFERENCES `projects` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sprints_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 5. Create sprint_tasks junction table
CREATE TABLE IF NOT EXISTS `sprint_tasks` (
  `id` char(36) NOT NULL,
  `sprint_id` char(36) NOT NULL,
  `task_id` char(36) NOT NULL,
  `added_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `added_by` char(36) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sprint_task` (`sprint_id`, `task_id`),
  KEY `idx_sprint_tasks_sprint_id` (`sprint_id`),
  KEY `idx_sprint_tasks_task_id` (`task_id`),
  CONSTRAINT `fk_sprint_tasks_sprint` FOREIGN KEY (`sprint_id`) REFERENCES `sprints` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sprint_tasks_task` FOREIGN KEY (`task_id`) REFERENCES `tasks` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_sprint_tasks_added_by` FOREIGN KEY (`added_by`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

-- 6. Add 'review' to scheduled_tasks status ENUM as well
ALTER TABLE `scheduled_tasks`
  MODIFY COLUMN `status` enum('todo','in_progress','review','done') NOT NULL DEFAULT 'todo';
