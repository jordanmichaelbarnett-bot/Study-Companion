-- Step submissions: student work submitted for AI review per step
create table step_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  assignment_id uuid not null references assignments(id) on delete cascade,
  step_number integer not null,
  content text not null,
  feedback text,
  score numeric,
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'revised')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index step_submissions_assignment_idx on step_submissions(assignment_id, step_number);
create index step_submissions_user_id_idx on step_submissions(user_id);

create trigger step_submissions_updated_at before update on step_submissions for each row execute function update_updated_at();

-- RLS
alter table step_submissions enable row level security;
create policy "Users can view own submissions" on step_submissions for select using (auth.uid() = user_id);
create policy "Users can create own submissions" on step_submissions for insert with check (auth.uid() = user_id);
create policy "Users can update own submissions" on step_submissions for update using (auth.uid() = user_id);
create policy "Users can delete own submissions" on step_submissions for delete using (auth.uid() = user_id);
