-- Notifications: push notifications to the Mac Dock app, browsers and phones (More → Notifications).
-- Run in the DIALBASE Supabase project, after the earlier migrations: SQL Editor → New query → paste → Run. Safe to run again.
--
-- How it works: once a minute the database looks for anything due (notify_collect), saves it in `notifications`, puts a
-- copy for each device in `push_outbox`, and calls https://dialbase.com/api/push. That function collects the outbox and delivers it.

do $$ begin
  if to_regclass('public.records') is null or to_regclass('public.calls') is null then
    raise exception 'This looks like the wrong project, or an earlier migration is missing. Run it in the DIALBASE project, after the others.';
  end if;
end $$;

create extension if not exists pg_cron;
create extension if not exists pg_net;

-- ================================================================ tables
-- The devices that have notifications turned on.
create table if not exists public.push_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 2000
    and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  label text not null default 'Device' check (length(label) <= 60),
  last_status int,                              -- the push service's last answer: 201 is delivered
  last_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists push_devices_user_idx on public.push_devices (user_id);

-- What each person wants to be told about, and when. Times are in their own time zone.
create table if not exists public.notify_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade default auth.uid(),
  callbacks boolean not null default true,
  callback_lead int not null default 5 check (callback_lead in (0, 5, 10, 15, 30)),   -- minutes before
  summary boolean not null default true,
  summary_time time not null default '08:45',
  tz text not null default 'Europe/London' check (length(tz) <= 60),
  updated_at timestamptz not null default now()
);

-- Everything sent, kept for 30 days. `keys` says what each one covered, so nothing is sent twice.
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  keys text[] not null default '{}',
  title text not null,
  body text not null default '',
  url text not null default '/',
  created_at timestamptz not null default now()
);
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc);

-- Private: waiting to be delivered, and the keys that sign each push. The app can't read either.
create table if not exists public.push_outbox (
  id uuid primary key default gen_random_uuid(),
  device_id uuid not null references public.push_devices (id) on delete cascade,
  payload jsonb not null,
  ttl int not null default 3600,                -- how long to keep trying if the device is asleep, in seconds
  created_at timestamptz not null default now()
);
create table if not exists public.push_config (
  id boolean primary key default true check (id),
  url text not null,
  secret text not null default gen_random_uuid()::text || gen_random_uuid()::text,
  vapid_public text,
  vapid_private text
);
insert into public.push_config (url) values ('https://dialbase.com/api/push') on conflict (id) do update set url = excluded.url;

-- ================================================================ access
alter table public.push_devices enable row level security;
alter table public.notify_prefs enable row level security;
alter table public.notifications enable row level security;
alter table public.push_outbox enable row level security;
alter table public.push_config enable row level security;
revoke all on public.push_devices, public.notify_prefs, public.notifications, public.push_outbox, public.push_config from anon, authenticated;

drop policy if exists "own push_devices read" on public.push_devices;
create policy "own push_devices read" on public.push_devices for select to authenticated using (user_id = auth.uid());
drop policy if exists "own push_devices delete" on public.push_devices;
create policy "own push_devices delete" on public.push_devices for delete to authenticated using (user_id = auth.uid());
drop policy if exists "own notify_prefs" on public.notify_prefs;
create policy "own notify_prefs" on public.notify_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists "own notifications" on public.notifications;
create policy "own notifications" on public.notifications for select to authenticated using (user_id = auth.uid());
grant select (id, user_id, endpoint, label, last_status, last_at, created_at), delete on public.push_devices to authenticated;
grant select, insert, update on public.notify_prefs to authenticated;
grant select on public.notifications to authenticated;

-- ================================================================ used by the app
-- The public signing key. The first device to turn notifications on makes the pair; after that it never changes.
create or replace function public.push_key(p_public text default null, p_private text default null) returns text
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_public is not null then
    if p_public !~ '^[A-Za-z0-9_-]{87}$' or p_private is null or p_private !~ '^[A-Za-z0-9_-]{43}$' then raise exception 'Not a valid key'; end if;
    update push_config set vapid_public = p_public, vapid_private = p_private where vapid_public is null;
  end if;
  return (select vapid_public from push_config);
end $$;

-- Turns notifications on for a device, or moves it to whoever is signed in there now.
create or replace function public.push_register(p_endpoint text, p_p256dh text, p_auth text, p_label text, p_tz text) returns uuid
language plpgsql security definer set search_path = public as $$
declare d uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into push_devices (user_id, endpoint, p256dh, auth, label) values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_label, 60))
    on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, label = excluded.label
    returning id into d;
  insert into notify_prefs (user_id, tz) values (auth.uid(), left(p_tz, 60)) on conflict (user_id) do nothing;
  return d;
end $$;

-- ================================================================ sending
create or replace function public.notify_add(u uuid, p_keys text[], p_title text, p_body text, p_url text, p_ttl int) returns void
language plpgsql security definer set search_path = public as $$
declare n uuid;
begin
  insert into notifications (user_id, keys, title, body, url) values (u, p_keys, left(p_title, 120), left(p_body, 300), p_url) returning id into n;
  insert into push_outbox (device_id, payload, ttl)
    select d.id, jsonb_build_object('id', n, 'title', left(p_title, 120), 'body', left(p_body, 300), 'url', p_url), p_ttl
    from push_devices d where d.user_id = u;
end $$;

create or replace function public.push_send() returns void
language plpgsql security definer set search_path = public as $$
declare c push_config;
begin
  if not exists (select 1 from push_outbox) then return; end if;
  select * into c from push_config;
  perform net.http_post(url := c.url, body := jsonb_build_object('secret', c.secret),
    headers := '{"Content-Type": "application/json"}'::jsonb, timeout_milliseconds := 20000);
end $$;

-- "Send a test" in the app. It goes the same way as a real one.
create or replace function public.push_test() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if not exists (select 1 from push_devices where user_id = auth.uid()) then raise exception 'Turn notifications on first.'; end if;
  if exists (select 1 from notifications where user_id = auth.uid() and keys = '{test}' and created_at > now() - interval '10 seconds') then
    raise exception 'Wait a few seconds before sending another test.';
  end if;
  perform notify_add(auth.uid(), '{test}', 'Test from Dialbase', 'Notifications are working on this device.', '/more/notifications', 600);
  perform push_send();
end $$;

-- Used by /api/push only: it has to give the secret. Hands over what's waiting, each one once.
create or replace function public.push_claim(p_secret text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c push_config; m jsonb;
begin
  select * into c from push_config;
  if p_secret is distinct from c.secret then return null; end if;
  with gone as (
    delete from push_outbox where id in (select id from push_outbox order by created_at limit 100 for update skip locked) returning *
  )
  select coalesce(jsonb_agg(jsonb_build_object('device', d.id, 'endpoint', d.endpoint, 'p256dh', d.p256dh, 'auth', d.auth, 'payload', g.payload, 'ttl', g.ttl)
    order by g.created_at), '[]') into m from gone g join push_devices d on d.id = g.device_id;
  return jsonb_build_object('public', c.vapid_public, 'private', c.vapid_private, 'messages', m);
end $$;

-- Used by /api/push only. Records how each delivery went, and drops devices that have turned notifications off (404 or 410).
create or replace function public.push_report(p_secret text, p_results jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_secret is distinct from (select secret from push_config) then return; end if;
  delete from push_devices d using jsonb_to_recordset(p_results) as r(device uuid, status int) where d.id = r.device and r.status in (404, 410);
  update push_devices d set last_status = r.status, last_at = now() from jsonb_to_recordset(p_results) as r(device uuid, status int) where d.id = r.device;
end $$;

-- ================================================================ what's due
create or replace function public.notify_sent(u uuid, k text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.notifications n where n.user_id = u and k = any (n.keys))
$$;

create or replace function public.notify_collect(p public.notify_prefs) returns void
language plpgsql security definer set search_path = public as $$
declare
  local timestamp := now() at time zone p.tz;
  starts timestamp := local::date + p.summary_time;
  k text; x record; n int; booked int; missed int;
begin
  -- Callbacks. Only ones with a time you picked: the automatic "try again tomorrow" after no answer or voicemail stays quiet.
  if p.callbacks then
    create temp table if not exists due_callbacks (key text, id uuid, business text, contact text, at timestamptz) on commit drop;
    truncate due_callbacks;
    insert into due_callbacks
      select 'callback:' || r.id || ':' || extract(epoch from r.next_call_at)::bigint, r.id, r.business_name, nullif(trim(r.contact_name), ''), r.next_call_at
      from records r
      join org_members m on m.org_id = r.org_id and m.user_id = p.user_id
      left join lateral (select c.outcome, c.callback_at, c.user_id from calls c where c.record_id = r.id order by c.created_at desc limit 1) c on true
      where r.status in ('callback', 'interested') and not r.on_tps
        and r.next_call_at <= now() + make_interval(mins => p.callback_lead) and r.next_call_at > now() - interval '15 minutes'
        and not (coalesce(c.outcome, '') in ('no_answer', 'voicemail') and c.callback_at is null)
        and coalesce(c.user_id, p.user_id) = p.user_id;
    delete from due_callbacks d where notify_sent(p.user_id, d.key);
    select count(*) into n from due_callbacks;
    if n > 3 then
      perform notify_add(p.user_id, (select array_agg(key) from due_callbacks), n || ' callbacks due',
        (select string_agg(coalesce(contact, business), ', ') from (select * from due_callbacks order by at limit 3) t) || ' and ' || (n - 3) || ' more', '/call', 3600);
    else
      for x in select * from due_callbacks order by at loop
        perform notify_add(p.user_id, array[x.key], 'Call back ' || coalesce(x.contact, x.business),
          case when x.contact is null then '' else x.business || ' · ' end || to_char(x.at at time zone p.tz, 'HH24:MI'), '/admin/records/' || x.id, 3600);
      end loop;
    end if;
  end if;

  -- Morning summary, on each organisation's calling days.
  k := 'summary:' || local::date;
  if p.summary and local >= starts and local < starts + interval '30 minutes' and not notify_sent(p.user_id, k) then
    select count(*) filter (where r.next_call_at is null or r.next_call_at <= now()),
           count(*) filter (where r.status = 'callback' and r.next_call_at > now() and (r.next_call_at at time zone p.tz)::date = local::date),
           count(*) filter (where r.status = 'callback' and r.next_call_at < now() - interval '1 day')
      into n, booked, missed
      from records r
      join org_members m on m.org_id = r.org_id and m.user_id = p.user_id
      left join settings s on s.org_id = r.org_id
      where r.status in ('new', 'callback', 'interested') and not r.on_tps
        and extract(dow from local)::int = any (coalesce(s.call_days, '{1,2,3,4,5,6}'));
    if n + booked > 0 then
      perform notify_add(p.user_id, array[k], 'Today''s calls',
        concat_ws(' · ', n || ' ready to call', case when booked > 0 then booked || case when booked = 1 then ' callback' else ' callbacks' end || ' later today' end,
          case when missed > 0 then missed || ' overdue' end), '/', 14400);
    end if;
  end if;
end $$;

-- Once a minute.
create or replace function public.push_tick() returns void
language plpgsql security definer set search_path = public as $$
declare p notify_prefs;
begin
  if not pg_try_advisory_xact_lock(hashtext('push_tick')) then return; end if;
  for p in select * from notify_prefs np where exists (select 1 from push_devices d where d.user_id = np.user_id) loop
    -- One person's problem never stops anyone else's notifications.
    begin perform notify_collect(p); exception when others then raise warning 'notify_collect: %', sqlerrm; end;
  end loop;
  delete from push_outbox where created_at < now() - interval '1 hour';
  delete from notifications where created_at < now() - interval '30 days';
  perform push_send();
end $$;

-- Only the app's own functions can be called from outside.
revoke execute on function public.push_key(text, text), public.push_register(text, text, text, text, text), public.push_test(),
  public.push_claim(text), public.push_report(text, jsonb), public.push_send(), public.push_tick(),
  public.notify_add(uuid, text[], text, text, text, int), public.notify_collect(public.notify_prefs), public.notify_sent(uuid, text)
  from public, anon, authenticated;
grant execute on function public.push_key(text, text), public.push_register(text, text, text, text, text), public.push_test() to authenticated;
grant execute on function public.push_claim(text), public.push_report(text, jsonb) to anon, authenticated;

select cron.schedule('push-tick', '* * * * *', 'select public.push_tick()');

-- Let the app see the changes straight away.
notify pgrst, 'reload schema';
