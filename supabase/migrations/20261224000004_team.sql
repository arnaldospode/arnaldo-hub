begin;

-- People who work with the photographer. They have no login: the owner manages everything.
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  role text not null default '' check (char_length(role) <= 80),
  phone text not null default '' check (phone ~ '^[0-9]{0,15}$'),
  rate integer not null default 0 check (rate >= 0),
  notes text not null default '' check (char_length(notes) <= 1000),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (user_id, id)
);

create table public.team_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null,
  member_id uuid not null,
  role text not null default '' check (char_length(role) <= 80),
  arrival time,
  place text not null default '' check (char_length(place) <= 160),
  fee integer not null default 0 check (fee >= 0),
  confirmation text not null default 'pendente' check (confirmation in ('pendente', 'confirmado', 'recusado')),
  notes text not null default '' check (char_length(notes) <= 500),
  expense_id uuid,
  unique (user_id, event_id, member_id),
  foreign key (user_id, event_id) references public.calendar_events (user_id, id) on delete cascade,
  -- A person with history is archived instead of deleted.
  foreign key (user_id, member_id) references public.team_members (user_id, id) on delete restrict,
  foreign key (user_id, expense_id) references public.finance_entries (user_id, id) on delete set null (expense_id)
);
create index team_assignments_member on public.team_assignments (user_id, member_id);
create index team_assignments_expense on public.team_assignments (user_id, expense_id) where expense_id is not null;

alter table public.team_members enable row level security;
alter table public.team_assignments enable row level security;
revoke all on public.team_members, public.team_assignments from public, anon, authenticated;
grant select, insert, update, delete on public.team_members, public.team_assignments to authenticated;
create policy team_members_owner on public.team_members for all to authenticated
  using (user_id = (select auth.uid()) and (select public.radar_member()))
  with check (user_id = (select auth.uid()) and (select public.radar_member()));
create policy team_assignments_owner on public.team_assignments for all to authenticated
  using (user_id = (select auth.uid()) and (select public.radar_member()))
  with check (user_id = (select auth.uid()) and (select public.radar_member()));

-- Turns the agreed payment into an expense of the event, once.
create function public.team_post_expense(assignment uuid) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  owner uuid := (select auth.uid()); item public.team_assignments; person text; happens date; entry uuid;
begin
  select * into item from public.team_assignments where id = assignment and user_id = owner for update;
  if not found or item.fee = 0 then raise exception 'Escala sem valor a lançar.'; end if;
  if item.expense_id is not null then return item.expense_id; end if;
  select name into strict person from public.team_members where user_id = owner and id = item.member_id;
  select event_date into strict happens from public.calendar_events where user_id = owner and id = item.event_id;
  insert into public.finance_entries (user_id, kind, description, category, gross, competence, due, event_id, details)
  values (owner, 'despesa', 'Equipe: ' || person, 'Pagamento de fotógrafos auxiliares', item.fee, happens, happens, item.event_id,
    jsonb_build_object('source', 'equipe'))
  returning id into entry;
  update public.team_assignments set expense_id = entry where id = item.id;
  return entry;
end $$;
revoke all on function public.team_post_expense(uuid) from public, anon, authenticated;
grant execute on function public.team_post_expense(uuid) to authenticated;

commit;
