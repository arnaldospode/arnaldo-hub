begin;

alter table public.calendar_events add unique (user_id, id);

create table public.event_simulations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 16000),
  updated_at timestamptz not null default now(),
  foreign key (user_id, event_id) references public.calendar_events(user_id, id) on delete set null (event_id)
);
create index event_simulations_user_updated on public.event_simulations(user_id, updated_at desc, id);
create index event_simulations_event on public.event_simulations(user_id, event_id) where event_id is not null;

create table public.event_calculator_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1000)
);

alter table public.event_simulations enable row level security;
alter table public.event_calculator_preferences enable row level security;
revoke all on public.event_simulations, public.event_calculator_preferences from public, anon, authenticated;
grant select, insert, update, delete on public.event_simulations, public.event_calculator_preferences to authenticated;

create policy event_simulations_owner on public.event_simulations for all to authenticated
  using ((select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check ((select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);

create policy event_calculator_preferences_owner on public.event_calculator_preferences for all to authenticated
  using ((select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check ((select auth.uid()) = user_id
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);

create function public.send_simulation_forecast(
  simulation_id uuid, expected_updated_at timestamptz, target_event_id uuid,
  gross_cents integer, commission_cents integer, expenses_cents integer
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  simulation public.event_simulations%rowtype;
  resolved_event_id uuid;
  forecast jsonb;
begin
  if gross_cents is null or commission_cents is null or expenses_cents is null
    or least(gross_cents, commission_cents, expenses_cents) < 0 then
    raise exception 'Invalid forecast';
  end if;
  select * into strict simulation from public.event_simulations
    where id = simulation_id and user_id = owner_id for update;
  if simulation.updated_at is distinct from expected_updated_at then
    raise exception 'Simulation changed';
  end if;

  forecast := jsonb_build_object('gross', gross_cents, 'commission', commission_cents, 'expenses', expenses_cents);
  resolved_event_id := coalesce(target_event_id, simulation.event_id);
  if resolved_event_id is null then
    insert into public.calendar_events(user_id, title, sport, city, event_date, workflow)
    values (owner_id, coalesce(nullif(btrim(simulation.data ->> 'title'), ''), simulation.data ->> 'sport'),
      simulation.data ->> 'sport', simulation.data ->> 'city', (simulation.data ->> 'date')::date,
      jsonb_build_object('forecast', forecast))
    returning id into resolved_event_id;
  else
    update public.calendar_events set workflow = jsonb_set(workflow, '{forecast}', forecast)
      where user_id = owner_id and id = resolved_event_id
      returning id into strict resolved_event_id;
  end if;

  update public.event_simulations set event_id = resolved_event_id
    where id = simulation_id and user_id = owner_id;
  return resolved_event_id;
end;
$$;

revoke all on function public.send_simulation_forecast(uuid,timestamptz,uuid,integer,integer,integer) from public, anon, authenticated;
grant execute on function public.send_simulation_forecast(uuid,timestamptz,uuid,integer,integer,integer) to authenticated;

commit;
