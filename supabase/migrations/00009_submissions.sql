-- Submissions: final assignment submission for review
create table submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  assignment_id uuid not null references assignments(id) on delete cascade,
  content text not null,
  review_summary text,
  rubric_scores jsonb default '[]',
  overall_score numeric,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'reviewed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index submissions_assignment_idx on submissions(assignment_id);
create index submissions_user_id_idx on submissions(user_id);

create trigger submissions_updated_at before update on submissions for each row execute function update_updated_at();

-- RLS
alter table submissions enable row level security;
create policy "Users can view own submissions" on submissions for select using (auth.uid() = user_id);
create policy "Users can create own submissions" on submissions for insert with check (auth.uid() = user_id);
create policy "Users can update own submissions" on submissions for update using (auth.uid() = user_id);
create policy "Users can delete own submissions" on submissions for delete using (auth.uid() = user_id);
