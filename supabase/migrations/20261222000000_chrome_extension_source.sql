-- Lets records say they were added with the Dialbase Chrome extension ("Via extension").
-- Safe to run again. Run it in Supabase → SQL Editor.
alter table public.records drop constraint if exists records_source_check;
alter table public.records add constraint records_source_check
  check (source is null or source in ('manual', 'ai_add', 'csv_import', 'chrome_extension'));

-- Fix records the extension already added, which were saved as "Manually".
-- They're recognised by the "Found on ..." note the extension writes.
update public.records set source = 'chrome_extension'
where source = 'manual'
  and created_at >= '2026-12-22'
  and notes ~ '^Found on (Google (Maps|Search)|https?://)';
