-- Allow authenticated users to view and claim orphaned rows (user_id IS NULL)
-- This enables migration of pre-auth data to the first user who logs in

-- Units
drop policy "Users can view own units" on units;
create policy "Users can view own units" on units for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own units" on units;
create policy "Users can update own units" on units for update using (auth.uid() = user_id or user_id is null);

-- Modules
drop policy "Users can view own modules" on modules;
create policy "Users can view own modules" on modules for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own modules" on modules;
create policy "Users can update own modules" on modules for update using (auth.uid() = user_id or user_id is null);

-- Content
drop policy "Users can view own content" on content;
create policy "Users can view own content" on content for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own content" on content;
create policy "Users can update own content" on content for update using (auth.uid() = user_id or user_id is null);

-- Assignments
drop policy "Users can view own assignments" on assignments;
create policy "Users can view own assignments" on assignments for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own assignments" on assignments;
create policy "Users can update own assignments" on assignments for update using (auth.uid() = user_id or user_id is null);

-- Study Guides
drop policy "Users can view own study guides" on study_guides;
create policy "Users can view own study guides" on study_guides for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own study guides" on study_guides;
create policy "Users can update own study guides" on study_guides for update using (auth.uid() = user_id or user_id is null);

-- Chat Sessions
drop policy "Users can view own chat sessions" on chat_sessions;
create policy "Users can view own chat sessions" on chat_sessions for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own chat sessions" on chat_sessions;
create policy "Users can update own chat sessions" on chat_sessions for update using (auth.uid() = user_id or user_id is null);

-- Chat Messages
drop policy "Users can view own chat messages" on chat_messages;
create policy "Users can view own chat messages" on chat_messages for select using (auth.uid() = user_id or user_id is null);

-- Assignment Progress
drop policy "Users can view own progress" on assignment_progress;
create policy "Users can view own progress" on assignment_progress for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own progress" on assignment_progress;
create policy "Users can update own progress" on assignment_progress for update using (auth.uid() = user_id or user_id is null);

-- Unit Resources
drop policy "Users can view own resources" on unit_resources;
create policy "Users can view own resources" on unit_resources for select using (auth.uid() = user_id or user_id is null);
drop policy "Users can update own resources" on unit_resources;
create policy "Users can update own resources" on unit_resources for update using (auth.uid() = user_id or user_id is null);
