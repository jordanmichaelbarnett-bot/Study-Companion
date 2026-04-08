-- Add professor_preferences at the unit level (aggregated from all video transcripts)
alter table units add column professor_preferences jsonb default '[]';
