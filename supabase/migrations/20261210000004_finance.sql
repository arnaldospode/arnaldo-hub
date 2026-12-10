begin;

alter table public.calendar_events add constraint calendar_events_owner_id unique (user_id, id);

create table public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 100),
  institution text not null default '',
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$'),
  opening bigint not null check (opening between -9000000000000 and 9000000000000),
  opening_date date not null,
  unique (user_id, id)
);

create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('receita','despesa','investimento','transferencia')),
  description text not null check (length(btrim(description)) between 1 and 180),
  category text not null default '',
  subcategory text not null default '',
  gross bigint not null check (gross between 0 and 9000000000000),
  fee bigint not null default 0 check (fee between 0 and gross),
  competence date not null,
  due date not null,
  state text not null default 'pendente' check (state in ('previsto','pendente','cancelado')),
  method text not null default '',
  platform text not null default '',
  notes text not null default '',
  attachment text check (attachment is null or split_part(attachment, '/', 1) = user_id::text),
  account_id uuid,
  to_account_id uuid,
  event_id uuid,
  series uuid,
  occurrence integer not null default 1 check (occurrence between 1 and 120),
  occurrences integer not null default 1 check (occurrences between occurrence and 120),
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 20000),
  unique (user_id, id),
  unique (user_id, series, occurrence),
  foreign key (user_id, account_id) references public.finance_accounts (user_id, id),
  foreign key (user_id, to_account_id) references public.finance_accounts (user_id, id),
  foreign key (user_id, event_id) references public.calendar_events (user_id, id) on delete set null (event_id),
  check (kind = 'receita' or fee = 0),
  check (case when kind = 'transferencia' then
    account_id is not null and to_account_id is not null and account_id <> to_account_id
    and event_id is null and state <> 'cancelado'
    else to_account_id is null end)
);
create index finance_entries_owner_period on public.finance_entries (user_id, competence, id);
create index finance_entries_owner_event on public.finance_entries (user_id, event_id);

create table public.finance_payments (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  entry_id uuid not null,
  account_id uuid,
  amount bigint not null check (amount between 1 and 9000000000000),
  paid_on date not null,
  foreign key (user_id, entry_id) references public.finance_entries (user_id, id) on delete cascade,
  foreign key (user_id, account_id) references public.finance_accounts (user_id, id)
);
create index finance_payments_owner_entry on public.finance_payments (user_id, entry_id);

create table public.finance_settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('categoria','plataforma','meta','simulacao')),
  name text not null check (length(btrim(name)) between 1 and 160),
  details jsonb not null default '{}' check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 20000),
  event_id uuid,
  created_at timestamptz not null default now(),
  foreign key (user_id, event_id) references public.calendar_events (user_id, id) on delete set null (event_id)
);
create index finance_settings_owner on public.finance_settings (user_id, kind);

do $$
declare target text;
begin
  foreach target in array array['finance_accounts', 'finance_entries', 'finance_payments', 'finance_settings'] loop
    execute format('alter table public.%I enable row level security', target);
    execute format('revoke all on public.%I from public, anon, authenticated', target);
    execute format('grant select, insert, update, delete on public.%I to authenticated', target);
    execute format(
      'create policy own_finance_rows on public.%I for all to authenticated using (
        user_id = (select auth.uid())
        and (select auth.jwt() -> ''app_metadata'' -> ''hub_access'') = ''true''::jsonb
        and (select auth.jwt() -> ''is_anonymous'') is distinct from ''true''::jsonb
      ) with check (
        user_id = (select auth.uid())
        and (select auth.jwt() -> ''app_metadata'' -> ''hub_access'') = ''true''::jsonb
        and (select auth.jwt() -> ''is_anonymous'') is distinct from ''true''::jsonb
      )', target);
  end loop;
end $$;

-- Both payment writes and entry updates serialize on the entry row.
create function public.finance_check_payment() returns trigger
language plpgsql set search_path = '' as $$
declare item public.finance_entries; paid bigint;
begin
  if tg_op = 'UPDATE' and (new.entry_id <> old.entry_id or new.user_id <> old.user_id) then
    raise exception 'Não é possível mover um pagamento entre lançamentos.';
  end if;
  select * into item from public.finance_entries
    where id = new.entry_id and user_id = new.user_id for update;
  if not found or item.kind = 'transferencia' or item.state = 'cancelado' then
    raise exception 'Este lançamento não aceita pagamentos.';
  end if;
  select coalesce(sum(amount), 0) into paid from public.finance_payments
    where entry_id = item.id and id <> new.id;
  if paid + new.amount > item.gross - item.fee then
    raise exception 'O valor supera o saldo pendente.';
  end if;
  return new;
end $$;

create trigger finance_check_payment before insert or update on public.finance_payments
for each row execute function public.finance_check_payment();

create function public.finance_check_entry() returns trigger
language plpgsql set search_path = '' as $$
declare paid bigint;
begin
  select coalesce(sum(amount), 0) into paid from public.finance_payments where entry_id = old.id;
  if paid > new.gross - new.fee or (paid > 0 and (new.state = 'cancelado' or old.kind <> new.kind)) then
    raise exception 'Revise os pagamentos realizados antes de alterar o lançamento.';
  end if;
  return new;
end $$;

create trigger finance_check_entry before update on public.finance_entries
for each row execute function public.finance_check_entry();

-- The normalized ledger projects legacy amounts directly from their source rows.
create view public.finance_ledger with (security_invoker = true) as
select f.id::text id, f.user_id, f.kind, f.description, f.category, f.subcategory,
  f.gross, f.fee, f.competence, f.due, f.state, f.method,
  coalesce(nullif(f.platform, ''), e.platform, '') platform,
  f.notes, f.attachment, f.account_id, f.to_account_id, f.event_id, f.series, f.occurrence, f.occurrences, f.details,
  null::text calendar_field, coalesce(e.sport, '') sport, coalesce(e.city, '') city
from public.finance_entries f left join public.calendar_events e on e.user_id = f.user_id and e.id = f.event_id
union all
select e.id::text || ':' || item.field, e.user_id, item.kind, e.title || ' · ' || item.label, item.category, '',
  item.amount, item.fee, e.event_date, e.event_date, 'pendente', '', e.platform, '', null,
  null::uuid, null::uuid, e.id, null::uuid, 1, 1, '{}'::jsonb, item.field, e.sport, e.city
from public.calendar_events e
cross join lateral (
  values
    ('earnings','receita','Venda de fotografias','Receita',e.earnings::bigint,case when (e.workflow #>> '{performance,commission}') ~ '^[0-9]{1,10}$' then (e.workflow #>> '{performance,commission}')::bigint else 0 end),
    ('fuel','despesa','Combustível','Combustível',e.fuel::bigint,0::bigint),
    ('food','despesa','Alimentação','Alimentação',e.food::bigint,0::bigint),
    ('lodging','despesa','Hospedagem','Hospedagem',e.lodging::bigint,0::bigint)
  union all
  select 'extra:' || (extra.ordinal-1), 'despesa', 'Outras despesas', extra.value->>'label',
    (extra.value->>'amount')::bigint, 0::bigint
  from jsonb_array_elements(e.extras) with ordinality as extra(value,ordinal)
) item(field,kind,category,label,amount,fee)
where item.amount <> 0 or item.fee <> 0;

revoke all on public.finance_ledger from public, anon, authenticated;
grant select on public.finance_ledger to authenticated;

create function public.finance_edit_calendar(
  event uuid, field text, expected bigint, expected_fee bigint, amount bigint, commission bigint
) returns boolean language plpgsql security invoker set search_path = '' as $$
declare item public.calendar_events; current_amount bigint; current_fee bigint; idx integer;
begin
  if amount < 0 or amount > 2147483647 or commission < 0 or commission > amount then
    raise exception 'Valores inválidos.';
  end if;
  select * into item from public.calendar_events where id = event and user_id = (select auth.uid()) for update;
  if not found then return false; end if;
  if field = 'earnings' then
    current_fee := case when (item.workflow #>> '{performance,commission}') ~ '^[0-9]{1,10}$' then (item.workflow #>> '{performance,commission}')::bigint else 0 end;
    if item.earnings <> expected or current_fee <> expected_fee then return false; end if;
    update public.calendar_events set earnings = amount, workflow = jsonb_set(
      workflow, '{performance}', coalesce(workflow->'performance','{}'::jsonb) || jsonb_build_object('commission',commission)
    ) where id = item.id;
  elsif field in ('fuel','food','lodging') then
    current_amount := (to_jsonb(item)->>field)::bigint;
    if current_amount <> expected then return false; end if;
    update public.calendar_events set
      fuel = case when field='fuel' then amount else item.fuel end,
      food = case when field='food' then amount else item.food end,
      lodging = case when field='lodging' then amount else item.lodging end
    where id = item.id;
  elsif field ~ '^extra:[0-9]{1,2}$' then
    idx := split_part(field,':',2)::integer;
    current_amount := (item.extras->idx->>'amount')::bigint;
    if current_amount is null or current_amount <> expected then return false; end if;
    update public.calendar_events set extras = case when amount = 0
      then extras - idx else jsonb_set(extras, array[idx::text,'amount'], to_jsonb(amount)) end
    where id = item.id;
  else return false;
  end if;
  return true;
end $$;

revoke all on function public.finance_edit_calendar(uuid,text,bigint,bigint,bigint,bigint) from public, anon;
grant execute on function public.finance_edit_calendar(uuid,text,bigint,bigint,bigint,bigint) to authenticated;

create function public.finance_edit_series(item_id uuid, patch jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare item public.finance_entries; changes public.finance_entries;
begin
  select * into item from public.finance_entries
  where id=item_id and user_id=(select auth.uid()) for update;
  if not found or item.series is null or item.occurrences < 2 then return false; end if;
  changes := jsonb_populate_record(null::public.finance_entries, patch);
  update public.finance_entries f set
    description=changes.description, category=changes.category, subcategory=changes.subcategory,
    gross=case when changes.gross=item.gross then f.gross else changes.gross end,
    fee=case when changes.fee=item.fee then f.fee else changes.fee end,
    competence=f.competence+(changes.competence-item.competence),
    due=f.due+(changes.due-item.due), state=changes.state, method=changes.method, platform=changes.platform,
    notes=changes.notes, attachment=changes.attachment, account_id=changes.account_id,
    event_id=changes.event_id, details=changes.details
  where f.user_id=item.user_id and f.series=item.series and f.occurrence>=item.occurrence;
  return true;
end $$;

revoke all on function public.finance_edit_series(uuid,jsonb) from public, anon;
grant execute on function public.finance_edit_series(uuid,jsonb) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('finance-receipts','finance-receipts',false,2500000,array['application/pdf','image/jpeg','image/png','image/webp']);

create policy finance_receipts_owner on storage.objects for all to authenticated
  using (bucket_id = 'finance-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check (bucket_id = 'finance-receipts' and (storage.foldername(name))[1] = (select auth.uid())::text and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);

commit;
