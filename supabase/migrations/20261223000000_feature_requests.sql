-- Feature requests: ideas for Dialbase, shown in More → Feature requests.
-- Safe to run again. Run it in Supabase → SQL Editor.
create table if not exists public.feature_requests (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  title text not null check (length(trim(title)) between 1 and 200),
  details text,
  status text not null default 'new' check (status in ('new', 'planned', 'done')),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists feature_requests_org_idx on public.feature_requests (org_id, created_at desc);

-- Same rule as the rest of Dialbase: you only see and change your own organisations' requests.
alter table public.feature_requests enable row level security;
drop policy if exists "members feature_requests" on public.feature_requests;
create policy "members feature_requests" on public.feature_requests for all to authenticated
  using (public.is_member(org_id)) with check (public.is_member(org_id));
grant select, insert, update, delete on public.feature_requests to authenticated;

-- Tell the app's data service about the new table straight away.
notify pgrst, 'reload schema';
