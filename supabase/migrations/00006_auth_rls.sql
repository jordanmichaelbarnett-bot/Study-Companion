-- Add user_id to all tables for multi-user support
-- Step 1: Add nullable user_id columns
alter table units add column user_id uuid references auth.users(id) on delete cascade;
alter table modules add column user_id uuid references auth.users(id) on delete cascade;
alter table content add column user_id uuid references auth.users(id) on delete cascade;
alter table assignments add column user_id uuid references auth.users(id) on delete cascade;
alter table study_guides add column user_id uuid references auth.users(id) on delete cascade;
alter table chat_sessions add column user_id uuid references auth.users(id) on delete cascade;
alter table chat_messages add column user_id uuid references auth.users(id) on delete cascade;
alter table assignment_progress add column user_id uuid references auth.users(id) on delete cascade;
alter table unit_resources add column user_id uuid references auth.users(id) on delete cascade;

-- Step 2: Create indexes for user_id lookups
create index units_user_id_idx on units(user_id);
create index modules_user_id_idx on modules(user_id);
create index content_user_id_idx on content(user_id);
create index assignments_user_id_idx on assignments(user_id);
create index study_guides_user_id_idx on study_guides(user_id);
create index chat_sessions_user_id_idx on chat_sessions(user_id);
create index chat_messages_user_id_idx on chat_messages(user_id);
create index assignment_progress_user_id_idx on assignment_progress(user_id);
create index unit_resources_user_id_idx on unit_resources(user_id);

-- Step 3: Enable RLS on all tables
alter table units enable row level security;
alter table modules enable row level security;
alter table content enable row level security;
alter table assignments enable row level security;
alter table study_guides enable row level security;
alter table chat_sessions enable row level security;
alter table chat_messages enable row level security;
alter table assignment_progress enable row level security;
alter table unit_resources enable row level security;

-- Step 4: Create RLS policies
-- Units
create policy "Users can view own units" on units for select using (auth.uid() = user_id);
create policy "Users can create own units" on units for insert with check (auth.uid() = user_id);
create policy "Users can update own units" on units for update using (auth.uid() = user_id);
create policy "Users can delete own units" on units for delete using (auth.uid() = user_id);

-- Modules
create policy "Users can view own modules" on modules for select using (auth.uid() = user_id);
create policy "Users can create own modules" on modules for insert with check (auth.uid() = user_id);
create policy "Users can update own modules" on modules for update using (auth.uid() = user_id);
create policy "Users can delete own modules" on modules for delete using (auth.uid() = user_id);

-- Content
create policy "Users can view own content" on content for select using (auth.uid() = user_id);
create policy "Users can create own content" on content for insert with check (auth.uid() = user_id);
create policy "Users can update own content" on content for update using (auth.uid() = user_id);
create policy "Users can delete own content" on content for delete using (auth.uid() = user_id);

-- Assignments
create policy "Users can view own assignments" on assignments for select using (auth.uid() = user_id);
create policy "Users can create own assignments" on assignments for insert with check (auth.uid() = user_id);
create policy "Users can update own assignments" on assignments for update using (auth.uid() = user_id);
create policy "Users can delete own assignments" on assignments for delete using (auth.uid() = user_id);

-- Study Guides
create policy "Users can view own study guides" on study_guides for select using (auth.uid() = user_id);
create policy "Users can create own study guides" on study_guides for insert with check (auth.uid() = user_id);
create policy "Users can update own study guides" on study_guides for update using (auth.uid() = user_id);
create policy "Users can delete own study guides" on study_guides for delete using (auth.uid() = user_id);

-- Chat Sessions
create policy "Users can view own chat sessions" on chat_sessions for select using (auth.uid() = user_id);
create policy "Users can create own chat sessions" on chat_sessions for insert with check (auth.uid() = user_id);
create policy "Users can update own chat sessions" on chat_sessions for update using (auth.uid() = user_id);
create policy "Users can delete own chat sessions" on chat_sessions for delete using (auth.uid() = user_id);

-- Chat Messages
create policy "Users can view own chat messages" on chat_messages for select using (auth.uid() = user_id);
create policy "Users can create own chat messages" on chat_messages for insert with check (auth.uid() = user_id);
create policy "Users can delete own chat messages" on chat_messages for delete using (auth.uid() = user_id);

-- Assignment Progress
create policy "Users can view own progress" on assignment_progress for select using (auth.uid() = user_id);
create policy "Users can create own progress" on assignment_progress for insert with check (auth.uid() = user_id);
create policy "Users can update own progress" on assignment_progress for update using (auth.uid() = user_id);
create policy "Users can delete own progress" on assignment_progress for delete using (auth.uid() = user_id);

-- Unit Resources
create policy "Users can view own resources" on unit_resources for select using (auth.uid() = user_id);
create policy "Users can create own resources" on unit_resources for insert with check (auth.uid() = user_id);
create policy "Users can update own resources" on unit_resources for update using (auth.uid() = user_id);
create policy "Users can delete own resources" on unit_resources for delete using (auth.uid() = user_id);

-- Step 5: Storage policies (authenticated users only)
-- Allow authenticated users to upload to their own folder
create policy "Authenticated users can upload" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can view own uploads" on storage.objects
  for select to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Users can delete own uploads" on storage.objects
  for delete to authenticated
  using (bucket_id = 'uploads' and (storage.foldername(name))[1] = auth.uid()::text);
