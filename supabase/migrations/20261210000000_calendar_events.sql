begin;

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 160),
  sport text not null default '' check (char_length(sport) <= 120),
  event_date date not null check (event_date between date '1900-01-01' and date '9998-12-31'),
  event_time time,
  city text not null default '' check (char_length(city) <= 120),
  venue text not null default '' check (char_length(venue) <= 160),
  platform text not null default '' check (char_length(platform) <= 120),
  status text not null default 'planejado' check (status in ('planejado', 'confirmado', 'realizado', 'cancelado')),
  notes text not null default '' check (char_length(notes) <= 3000),
  earnings integer not null default 0 check (earnings >= 0),
  fuel integer not null default 0 check (fuel >= 0),
  food integer not null default 0 check (food >= 0),
  lodging integer not null default 0 check (lodging >= 0),
  extras jsonb not null default '[]'::jsonb,
  check (case when jsonb_typeof(extras) = 'array' then
    jsonb_array_length(extras) <= 30 and not jsonb_path_exists(extras,
      '$[*] ? (@.type() != "object" || !(exists(@.label)) || !(exists(@.amount)) || @.label.type() != "string" || !(@.label like_regex "^.{1,120}$" flag "s") || @.amount.type() != "number" || @.amount < 0 || @.amount > 2147483647 || @.amount != @.amount.floor())')
    else false end)
);

create index calendar_events_owner_date on public.calendar_events (user_id, event_date, event_time, id);
alter table public.calendar_events enable row level security;
revoke all on public.calendar_events from public, anon, authenticated;
grant select, insert, update, delete on public.calendar_events to authenticated;

create policy calendar_events_owner on public.calendar_events
  for all to authenticated
  using (
    (select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb
  )
  with check (
    (select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb
  );

commit;
