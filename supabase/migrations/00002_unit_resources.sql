-- Unit resources: textbooks and reference materials at the unit level
create table unit_resources (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid not null references units(id) on delete cascade,
  title text not null,
  resource_type text not null default 'textbook',
  file_path text,
  body text,
  token_count integer default 0,
  metadata jsonb default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index unit_resources_unit_id_idx on unit_resources(unit_id);

create trigger unit_resources_updated_at before update on unit_resources
  for each row execute function update_updated_at();

alter table unit_resources disable row level security;

-- Storage bucket for resource PDFs
insert into storage.buckets (id, name, public) values ('resources', 'resources', true)
on conflict (id) do nothing;

-- Storage access policies
create policy "Public read access on resources" on storage.objects
  for select using (bucket_id = 'resources');

create policy "Allow uploads to resources" on storage.objects
  for insert with check (bucket_id = 'resources');

create policy "Allow deletes from resources" on storage.objects
  for delete using (bucket_id = 'resources');
