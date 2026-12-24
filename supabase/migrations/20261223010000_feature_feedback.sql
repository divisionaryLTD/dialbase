-- Your star ratings (0 to 5) and notes on Dialbase's features, shown in More → Features.
-- Safe to run again. Run it in Supabase → SQL Editor.
create table if not exists public.feature_feedback (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  feature_id text not null check (length(feature_id) between 1 and 60),
  rating smallint check (rating between 0 and 5),   -- empty means not rated, which isn't the same as 0
  notes text,
  updated_at timestamptz not null default now(),
  primary key (user_id, feature_id)
);

drop trigger if exists feature_feedback_touch on public.feature_feedback;
create trigger feature_feedback_touch before update on public.feature_feedback for each row execute function public.touch_updated_at();

-- Each person sees and changes only their own.
alter table public.feature_feedback enable row level security;
drop policy if exists "own feature_feedback" on public.feature_feedback;
create policy "own feature_feedback" on public.feature_feedback for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.feature_feedback to authenticated;

-- Tell the app's data service about the new table straight away.
notify pgrst, 'reload schema';
