-- Units: course units
create table units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null,
  term text not null,
  blackboard_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Modules: belong to a unit, position-ordered
create table modules (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references units(id) on delete cascade,
  title text not null,
  position integer not null default 0,
  blackboard_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index modules_unit_id_idx on modules(unit_id);

-- Content: extracted text + source metadata
create type source_type as enum (
  'scraped_html',
  'scraped_textbook',
  'uploaded_pdf',
  'uploaded_text',
  'video_transcript',
  'screen_recording',
  'scholar_source'
);

create table content (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references modules(id) on delete cascade,
  title text not null,
  body text not null,
  source_type source_type not null,
  source_url text,
  token_count integer not null default 0,
  metadata jsonb default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index content_module_id_idx on content(module_id);

-- Assignments: belong to a unit
create table assignments (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references units(id) on delete cascade,
  title text not null,
  brief text not null,
  due_date timestamptz,
  rubric jsonb default '[]',
  weighting numeric,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index assignments_unit_id_idx on assignments(unit_id);

-- Study guides: AI-generated backwards-pass analysis
create table study_guides (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null unique references assignments(id) on delete cascade,
  summary text not null,
  key_topics jsonb not null default '[]',
  approach_steps jsonb not null default '[]',
  callouts jsonb not null default '[]',
  professor_preferences jsonb default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index study_guides_assignment_id_idx on study_guides(assignment_id);

-- Chat sessions
create table chat_sessions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid references assignments(id) on delete set null,
  unit_id uuid references units(id) on delete set null,
  title text not null default 'New Chat',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Chat messages
create table chat_messages (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references chat_sessions(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  created_at timestamptz not null default now()
);

create index chat_messages_session_id_idx on chat_messages(session_id);

-- Updated_at trigger function
create or replace function update_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

-- Apply updated_at triggers
create trigger units_updated_at before update on units for each row execute function update_updated_at();
create trigger modules_updated_at before update on modules for each row execute function update_updated_at();
create trigger content_updated_at before update on content for each row execute function update_updated_at();
create trigger assignments_updated_at before update on assignments for each row execute function update_updated_at();
create trigger study_guides_updated_at before update on study_guides for each row execute function update_updated_at();
create trigger chat_sessions_updated_at before update on chat_sessions for each row execute function update_updated_at();

-- Disable RLS (single-user app, no auth)
alter table units disable row level security;
alter table modules disable row level security;
alter table content disable row level security;
alter table assignments disable row level security;
alter table study_guides disable row level security;
alter table chat_sessions disable row level security;
alter table chat_messages disable row level security;
