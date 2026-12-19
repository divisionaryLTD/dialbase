-- How each record was added: by hand, with AI Add record, or from a CSV import.
-- Records that existed before this change are left blank ("Not recorded").
-- Safe to run again. Run it in Supabase → SQL Editor.
alter table public.records add column if not exists source text;
alter table public.records drop constraint if exists records_source_check;
alter table public.records add constraint records_source_check
  check (source is null or source in ('manual', 'ai_add', 'csv_import'));
alter table public.records alter column source set default 'manual';
create index if not exists records_org_source_idx on public.records (org_id, source);
