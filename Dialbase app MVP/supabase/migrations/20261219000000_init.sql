-- Dialbase schema: organisations, networks, records, calls.
-- Run once on a new Supabase project: SQL Editor → New query → paste → Run.
-- Safe to run again (it skips what already exists).

create extension if not exists "pgcrypto";

-- ================================================================ organisations
create table if not exists public.organisations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

create table if not exists public.org_members (
  org_id uuid not null references public.organisations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists org_members_user_idx on public.org_members (user_id);

-- Is the signed-in user a member of this organisation?
create or replace function public.is_member(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid())
$$;

create or replace function public.is_org_admin(o uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.org_members m where m.org_id = o and m.user_id = auth.uid() and m.role in ('owner', 'admin'))
$$;

-- Creates an organisation with the caller as its owner, plus default settings.
create or replace function public.create_organisation(org_name text) returns public.organisations
language plpgsql security definer set search_path = public as $$
declare o public.organisations;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  insert into public.organisations (name, created_by) values (trim(org_name), auth.uid()) returning * into o;
  insert into public.org_members (org_id, user_id, role) values (o.id, auth.uid(), 'owner');
  insert into public.settings (org_id) values (o.id);
  return o;
end $$;

-- ================================================================ settings (one row per organisation)
create table if not exists public.settings (
  org_id uuid primary key references public.organisations (id) on delete cascade,
  call_window_start time not null default '09:00',
  call_window_end   time not null default '20:00',
  call_days int[] not null default '{1,2,3,4,5,6}',   -- 0 = Sunday … 6 = Saturday
  require_tps_check boolean not null default true,
  updated_at timestamptz not null default now()
);

-- ================================================================ networks
-- A network is one service type you're building coverage for, e.g. Plumbing.
create table if not exists public.networks (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  services text[] not null default '{}',       -- this network's own services list
  target_areas text[] not null default '{}',   -- postcode districts to cover, e.g. {PO19,PO20}
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (org_id, name)
);
create index if not exists networks_org_idx on public.networks (org_id);

-- ================================================================ records
create table if not exists public.records (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  business_name text not null,
  contact_name text,
  phone text,
  email text,
  postcode text,
  district text generated always as (
    upper(split_part(trim(coalesce(postcode, '')), ' ', 1))
  ) stored,
  areas text[] not null default '{}',          -- districts this business covers
  status text not null default 'new'
    check (status in ('new', 'callback', 'interested', 'joined', 'verified', 'not_interested', 'do_not_call')),
  -- Draft: a core field (contact name, phone number, email) is still missing.
  is_draft boolean generated always as (
    coalesce(trim(contact_name), '') = '' or coalesce(trim(phone), '') = '' or coalesce(trim(email), '') = ''
  ) stored,
  tps_checked boolean not null default false,
  on_tps boolean not null default false,
  consent boolean not null default false,
  notes text,
  next_call_at timestamptz,
  last_called_at timestamptz,
  call_count int not null default 0,
  created_by uuid references auth.users (id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists records_org_status_idx on public.records (org_id, status);
create index if not exists records_org_next_idx   on public.records (org_id, next_call_at);
create index if not exists records_org_district_idx on public.records (org_id, district);
create index if not exists records_org_name_idx on public.records (org_id, lower(business_name));

-- One record can sit in several networks, with that network's services.
create table if not exists public.record_networks (
  record_id uuid not null references public.records (id) on delete cascade,
  network_id uuid not null references public.networks (id) on delete cascade,
  org_id uuid not null references public.organisations (id) on delete cascade,
  services text[] not null default '{}',
  created_at timestamptz not null default now(),
  primary key (record_id, network_id)
);
create index if not exists record_networks_network_idx on public.record_networks (network_id);

-- Network-specific record fields, e.g. "Gas Safe registered?".
-- ask_on_call puts the question on the call screen; required_to_verify must be answered before a record is Verified.
create table if not exists public.network_fields (
  id uuid primary key default gen_random_uuid(),
  network_id uuid not null references public.networks (id) on delete cascade,
  org_id uuid not null references public.organisations (id) on delete cascade,
  label text not null check (length(trim(label)) > 0),
  type text not null default 'text' check (type in ('text', 'yes_no', 'number', 'date', 'choice', 'company_list')),
  options text[] not null default '{}',       -- choices, or known companies for a company list
  ask_on_call boolean not null default true,
  required_to_verify boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists network_fields_network_idx on public.network_fields (network_id, sort);

-- A record's answers to network fields. value is JSON: a string, number, boolean or list.
create table if not exists public.record_answers (
  record_id uuid not null references public.records (id) on delete cascade,
  field_id uuid not null references public.network_fields (id) on delete cascade,
  org_id uuid not null references public.organisations (id) on delete cascade,
  value jsonb not null,
  updated_by uuid references auth.users (id) on delete set null default auth.uid(),
  updated_at timestamptz not null default now(),
  primary key (record_id, field_id)
);

-- ================================================================ calls
create table if not exists public.calls (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.organisations (id) on delete cascade,
  record_id uuid not null references public.records (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null default auth.uid(),
  outcome text not null
    check (outcome in ('no_answer', 'voicemail', 'callback', 'interested', 'joined', 'not_interested', 'wrong_number', 'do_not_call')),
  notes text,
  callback_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists calls_org_created_idx on public.calls (org_id, created_at desc);
create index if not exists calls_record_idx on public.calls (record_id, created_at desc);

-- ================================================================ triggers
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists records_touch on public.records;
create trigger records_touch before update on public.records for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings for each row execute function public.touch_updated_at();
drop trigger if exists networks_touch on public.networks;
create trigger networks_touch before update on public.networks for each row execute function public.touch_updated_at();

-- Linked rows must belong to the same organisation as their record.
create or replace function public.same_org_as_record() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.records r where r.id = new.record_id and r.org_id = new.org_id) then
    raise exception 'Record is not in this organisation';
  end if;
  return new;
end $$;

create or replace function public.network_same_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.networks n where n.id = new.network_id and n.org_id = new.org_id) then
    raise exception 'Network is not in this organisation';
  end if;
  return new;
end $$;

drop trigger if exists record_networks_org on public.record_networks;
create trigger record_networks_org before insert or update on public.record_networks for each row execute function public.same_org_as_record();
drop trigger if exists record_networks_net_org on public.record_networks;
create trigger record_networks_net_org before insert or update on public.record_networks for each row execute function public.network_same_org();
drop trigger if exists answers_org on public.record_answers;
create trigger answers_org before insert or update on public.record_answers for each row execute function public.same_org_as_record();

create or replace function public.field_same_org() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'network_fields' then
    if not exists (select 1 from public.networks n where n.id = new.network_id and n.org_id = new.org_id) then
      raise exception 'Network is not in this organisation';
    end if;
  else
    if not exists (select 1 from public.network_fields f where f.id = new.field_id and f.org_id = new.org_id) then
      raise exception 'Field is not in this organisation';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists network_fields_org on public.network_fields;
create trigger network_fields_org before insert or update on public.network_fields for each row execute function public.field_same_org();
drop trigger if exists answers_field_org on public.record_answers;
create trigger answers_field_org before insert or update on public.record_answers for each row execute function public.field_same_org();

drop trigger if exists calls_org on public.calls;
create trigger calls_org before insert on public.calls for each row execute function public.same_org_as_record();

-- Logging a call updates its record.
create or replace function public.apply_call() returns trigger
language plpgsql security invoker as $$
begin
  update public.records r set
    last_called_at = new.created_at,
    call_count = r.call_count + 1,
    status = case new.outcome
      when 'callback'       then 'callback'
      when 'no_answer'      then case when r.status = 'new' then 'callback' else r.status end
      when 'voicemail'      then case when r.status = 'new' then 'callback' else r.status end
      when 'interested'     then 'interested'
      when 'joined'         then case when r.status = 'verified' then 'verified' else 'joined' end
      when 'not_interested' then 'not_interested'
      when 'wrong_number'   then 'not_interested'
      when 'do_not_call'    then 'do_not_call'
      else r.status end,
    next_call_at = case
      when new.outcome = 'callback' then new.callback_at
      when new.outcome in ('no_answer', 'voicemail') then coalesce(new.callback_at, new.created_at + interval '1 day')
      when new.outcome = 'interested' then coalesce(new.callback_at, r.next_call_at)
      else null end
  where r.id = new.record_id and r.org_id = new.org_id;
  return new;
end $$;

drop trigger if exists calls_apply on public.calls;
create trigger calls_apply after insert on public.calls for each row execute function public.apply_call();

-- ================================================================ row level security
-- Members see and change their organisations' data only.
alter table public.organisations   enable row level security;
alter table public.org_members     enable row level security;
alter table public.settings        enable row level security;
alter table public.networks        enable row level security;
alter table public.records         enable row level security;
alter table public.record_networks enable row level security;
alter table public.calls           enable row level security;
alter table public.network_fields  enable row level security;
alter table public.record_answers  enable row level security;

drop policy if exists "members read org" on public.organisations;
create policy "members read org" on public.organisations for select using (public.is_member(id));
drop policy if exists "admins rename org" on public.organisations;
create policy "admins rename org" on public.organisations for update using (public.is_org_admin(id)) with check (public.is_org_admin(id));
-- (new organisations are created through create_organisation())

drop policy if exists "members read members" on public.org_members;
create policy "members read members" on public.org_members for select using (public.is_member(org_id));
drop policy if exists "admins manage members" on public.org_members;
create policy "admins manage members" on public.org_members for all using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

drop policy if exists "members read settings" on public.settings;
create policy "members read settings" on public.settings for select using (public.is_member(org_id));
drop policy if exists "admins write settings" on public.settings;
create policy "admins write settings" on public.settings for all using (public.is_org_admin(org_id)) with check (public.is_org_admin(org_id));

drop policy if exists "members networks" on public.networks;
create policy "members networks" on public.networks for all using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists "members records" on public.records;
create policy "members records" on public.records for all using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists "members record_networks" on public.record_networks;
create policy "members record_networks" on public.record_networks for all using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists "members calls" on public.calls;
create policy "members calls" on public.calls for all using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists "members network_fields" on public.network_fields;
create policy "members network_fields" on public.network_fields for all using (public.is_member(org_id)) with check (public.is_member(org_id));

drop policy if exists "members record_answers" on public.record_answers;
create policy "members record_answers" on public.record_answers for all using (public.is_member(org_id)) with check (public.is_member(org_id));

grant execute on function public.create_organisation(text) to authenticated;
