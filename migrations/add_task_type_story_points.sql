-- Migration: Add task type (story, task, bug) and story_points
-- Date: 2026-03-31
-- Aligns with Scrum hierarchy: Epic(Project) > Story > Task/Sub-task/Bug

-- 1. Add `type` column to tasks (story, task, bug)
ALTER TABLE `tasks`
  ADD COLUMN `type` enum('story','task','bug') NOT NULL DEFAULT 'task' AFTER `status`;

-- 2. Add `story_points` column for estimation
ALTER TABLE `tasks`
  ADD COLUMN `story_points` int DEFAULT NULL AFTER `type`;

-- 3. Add index for type filtering
ALTER TABLE `tasks`
  ADD KEY `idx_tasks_type` (`type`);

-- 4. Add index for backlog queries (project + type + not in sprint)
ALTER TABLE `tasks`
  ADD KEY `idx_tasks_project_type` (`projectId`, `type`);
