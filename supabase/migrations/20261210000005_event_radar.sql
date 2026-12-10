begin;
create function public.radar_member() returns boolean language sql stable set search_path = '' as $$
  select auth.uid() is not null
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') is not distinct from 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb
$$;
create function public.radar_admin() returns boolean language sql stable set search_path = '' as $$
  select public.radar_member() and (select auth.jwt() -> 'app_metadata' -> 'radar_admin') is not distinct from 'true'::jsonb
$$;
revoke all on function public.radar_member(),public.radar_admin() from public,anon;
grant execute on function public.radar_member(),public.radar_admin() to authenticated;
create function public.radar_key(value text) returns text language sql immutable strict set search_path = '' as $$
  select trim(regexp_replace(translate(lower(value),'áàãâäéèêëíìîïóòõôöúùûüç','aaaaaeeeeiiiiooooouuuuc'),'[^a-z0-9]+',' ','g'))
$$;
create table public.radar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check(length(trim(title)) between 1 and 160),
  sport text not null check(length(trim(sport)) between 1 and 120),
  event_date date not null check(event_date between '1900-01-01' and '9998-12-31'),
  event_time time,
  city text not null check(length(trim(city)) between 1 and 110),
  state text not null check(state in ('AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO')),
  venue text not null default '' check(length(venue)<=160),
  organizer text not null default '' check(length(organizer)<=160),
  source_url text not null check(length(source_url)<=1500 and source_url ~* '^https?://[^[:space:]]+$'),
  registration_url text check(length(registration_url)<=1500 and registration_url ~* '^https?://[^[:space:]]+$'),
  commercial_email text check(length(commercial_email)<=254),
  whatsapp text check(whatsapp ~ '^[0-9]{10,15}$'),
  participants integer check(participants>0),
  announcement_date date,
  discovered_at timestamptz not null default now(),
  verified_at timestamptz,
  confidence text not null default 'pendente' check(confidence in ('pendente','oficial','secundaria','conflito','adiado','cancelado')),
  registration_open boolean,
  notes text not null default '' check(length(notes)<=2000),
  latitude double precision check(latitude between -90 and 90),
  longitude double precision check(longitude between -180 and 180),
  published boolean not null default false,
  check((latitude is null) = (longitude is null)),
  check(not published or (confidence <> 'pendente' and verified_at is not null))
);
create unique index radar_identity on public.radar_events(public.radar_key(title),event_date,public.radar_key(sport),public.radar_key(city),state);
create index radar_catalog on public.radar_events(event_date,id) where published;
create table public.radar_favorites (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.radar_events(id) on delete cascade,
  primary key(user_id,event_id)
);
create table public.radar_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null check(jsonb_typeof(settings)='object' and octet_length(settings::text)<=12000)
);
create table public.radar_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid references public.radar_events(id) on delete set null,
  kind text not null check(kind in ('sugestao','correcao')),
  details jsonb not null check(jsonb_typeof(details)='object' and octet_length(details::text)<=12000),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);
create index radar_submissions_owner on public.radar_submissions(user_id,created_at desc);
alter table public.calendar_events add column radar_event_id uuid references public.radar_events(id) on delete set null;
create unique index calendar_radar_once on public.calendar_events(user_id,radar_event_id) where radar_event_id is not null;
alter table public.radar_events enable row level security;
alter table public.radar_favorites enable row level security;
alter table public.radar_profiles enable row level security;
alter table public.radar_submissions enable row level security;
revoke all on public.radar_events,public.radar_favorites,public.radar_profiles,public.radar_submissions from public,anon,authenticated;
grant select,insert,update,delete on public.radar_events,public.radar_favorites,public.radar_profiles to authenticated;
grant select,insert,update on public.radar_submissions to authenticated;
create policy radar_catalog_read on public.radar_events for select to authenticated using ((published and (select public.radar_member())) or (select public.radar_admin()));
create policy radar_catalog_admin on public.radar_events for all to authenticated using ((select public.radar_admin())) with check ((select public.radar_admin()));
create policy radar_favorites_owner on public.radar_favorites for all to authenticated
  using (user_id=(select auth.uid()) and (select public.radar_member()))
  with check (user_id=(select auth.uid()) and (select public.radar_member()) and exists(select 1 from public.radar_events e where e.id=event_id and e.published));
create policy radar_profiles_owner on public.radar_profiles for all to authenticated using (user_id=(select auth.uid()) and (select public.radar_member())) with check (user_id=(select auth.uid()) and (select public.radar_member()));
create policy radar_submissions_read on public.radar_submissions for select to authenticated using ((user_id=(select auth.uid()) and (select public.radar_member())) or (select public.radar_admin()));
create policy radar_submissions_submit on public.radar_submissions for insert to authenticated
  with check (user_id=(select auth.uid()) and (select public.radar_member()) and reviewed_at is null
    and (event_id is null or exists(select 1 from public.radar_events e where e.id=event_id and e.published)));
create policy radar_submissions_review on public.radar_submissions for update to authenticated using ((select public.radar_admin())) with check ((select public.radar_admin()));

create function public.radar_import(event_key uuid, draft jsonb) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  owner_id uuid := auth.uid();
  source public.radar_events;
  candidate public.calendar_events;
  existing uuid;
begin
  if not public.radar_member() then return null; end if;
  select * into source from public.radar_events where id=event_key and published;
  if not found or source.confidence in ('adiado','cancelado') then return null; end if;
  candidate := jsonb_populate_record(null::public.calendar_events,draft);
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text || event_key::text,0));
  select c.id into existing from public.calendar_events c where c.user_id=owner_id and
    (c.radar_event_id=event_key or (c.event_date=source.event_date and public.radar_key(c.title)=public.radar_key(source.title)
      and public.radar_key(c.city) in (public.radar_key(source.city),public.radar_key(source.city || ' ' || source.state))))
    order by (c.radar_event_id=event_key) desc nulls last limit 1;
  if found then return existing; end if;
  insert into public.calendar_events(user_id,radar_event_id,title,sport,event_date,event_time,city,venue,notes,workflow)
    values(owner_id,event_key,candidate.title,candidate.sport,candidate.event_date,candidate.event_time,candidate.city,candidate.venue,candidate.notes,candidate.workflow)
    returning id into existing;
  return existing;
end $$;
revoke all on function public.radar_import(uuid,jsonb) from public,anon;
grant execute on function public.radar_import(uuid,jsonb) to authenticated;
commit;
