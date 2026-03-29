-- Track student progress through assignment steps
create table assignment_progress (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references assignments(id) on delete cascade,
  step_number integer not null,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'completed')),
  notes text, -- student's work/notes for this step
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index assignment_progress_unique_step on assignment_progress(assignment_id, step_number);
create index assignment_progress_assignment_id_idx on assignment_progress(assignment_id);

-- Add indexes on chat_sessions for faster lookups
create index chat_sessions_assignment_id_idx on chat_sessions(assignment_id);
create index chat_sessions_unit_id_idx on chat_sessions(unit_id);

-- Updated_at trigger
create trigger assignment_progress_updated_at before update on assignment_progress
  for each row execute function update_updated_at();

-- Disable RLS (single-user app)
alter table assignment_progress disable row level security;
