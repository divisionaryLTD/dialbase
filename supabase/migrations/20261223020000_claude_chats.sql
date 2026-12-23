-- Claude Code chats started from a feature request (More → Feature requests → Send to Claude).
-- Needs 20261223000000_feature_requests.sql first. Safe to run again. Run it in Supabase → SQL Editor.
create table if not exists public.claude_chats (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.feature_requests (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  message text check (length(message) <= 5000),
  url text not null check (url like 'https://claude.ai/%'),
  created_at timestamptz not null default now()
);
create index if not exists claude_chats_request_idx on public.claude_chats (request_id, created_at desc);

-- You only see your own chats, and can only add them to requests you can see.
alter table public.claude_chats enable row level security;
drop policy if exists "own claude_chats" on public.claude_chats;
create policy "own claude_chats" on public.claude_chats for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and exists (select 1 from public.feature_requests f where f.id = request_id and public.is_member(f.org_id)));
grant select, insert, delete on public.claude_chats to authenticated;

-- Tell the app's data service about the new table straight away.
notify pgrst, 'reload schema';
