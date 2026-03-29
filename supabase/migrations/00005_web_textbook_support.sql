-- Add source_url for web-based textbooks
alter table unit_resources add column source_url text;

-- Index for quick lookup by resource type
create index unit_resources_type_idx on unit_resources(resource_type);
