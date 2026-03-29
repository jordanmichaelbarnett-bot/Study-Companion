-- Add file_path to assignments for storing uploaded PDF briefs
alter table assignments add column file_path text;

-- Allow brief to be empty when a PDF is uploaded
alter table assignments alter column brief set default '';
