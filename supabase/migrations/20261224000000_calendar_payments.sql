begin;

-- Amounts typed in the Calendar live in calendar_events, so their payments
-- point to the event and field instead of a finance entry. Existing rows are kept.
alter table public.finance_payments
  alter column entry_id drop not null,
  add column event_id uuid,
  add column calendar_field text check (calendar_field ~ '^(earnings|fuel|food|lodging|extra:[0-9]{1,2})$'),
  add constraint finance_payments_event foreign key (user_id, event_id)
    references public.calendar_events (user_id, id) on delete cascade,
  add constraint finance_payments_target check (
    (entry_id is not null and event_id is null and calendar_field is null)
    or (entry_id is null and event_id is not null and calendar_field is not null)
  );
create index finance_payments_owner_event on public.finance_payments (user_id, event_id, calendar_field);

-- Net amount of one Calendar field: sales after commission, or the expense itself.
create function public.finance_calendar_net(item public.calendar_events, field text) returns bigint
language sql immutable set search_path = '' as $$
  select coalesce(case
    when field = 'earnings' then item.earnings::bigint -
      case when (item.workflow #>> '{performance,commission}') ~ '^[0-9]{1,10}$'
        then (item.workflow #>> '{performance,commission}')::bigint else 0 end
    when field = 'fuel' then item.fuel::bigint
    when field = 'food' then item.food::bigint
    when field = 'lodging' then item.lodging::bigint
    when field like 'extra:%' then (item.extras -> split_part(field, ':', 2)::integer ->> 'amount')::bigint
  end, 0)
$$;
revoke all on function public.finance_calendar_net(public.calendar_events, text) from public, anon;
grant execute on function public.finance_calendar_net(public.calendar_events, text) to authenticated;

create or replace function public.finance_check_payment() returns trigger
language plpgsql set search_path = '' as $$
declare item public.finance_entries; source public.calendar_events; paid bigint;
begin
  if tg_op = 'UPDATE' and (new.entry_id is distinct from old.entry_id or new.user_id <> old.user_id
    or new.event_id is distinct from old.event_id or new.calendar_field is distinct from old.calendar_field) then
    raise exception 'Não é possível mover um pagamento entre lançamentos.';
  end if;
  if new.event_id is not null then
    select * into source from public.calendar_events
      where id = new.event_id and user_id = new.user_id for update;
    if not found then raise exception 'Este lançamento não aceita pagamentos.'; end if;
    select coalesce(sum(amount), 0) into paid from public.finance_payments
      where user_id = new.user_id and event_id = new.event_id and calendar_field = new.calendar_field and id <> new.id;
    if paid + new.amount > public.finance_calendar_net(source, new.calendar_field) then
      raise exception 'O valor supera o saldo pendente.';
    end if;
    return new;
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

-- An event cannot drop below what was already settled. Extra expenses are
-- positional, so a settled one must also keep its place and description.
create function public.finance_check_calendar() returns trigger
language plpgsql set search_path = '' as $$
declare settled record;
begin
  for settled in select calendar_field field, sum(amount) paid from public.finance_payments
    where user_id = old.user_id and event_id = old.id group by calendar_field
  loop
    if settled.paid > public.finance_calendar_net(new, settled.field)
      or (settled.field like 'extra:%' and
        (new.extras -> split_part(settled.field, ':', 2)::integer ->> 'label')
          is distinct from (old.extras -> split_part(settled.field, ':', 2)::integer ->> 'label'))
    then
      raise exception 'Estorne as baixas antes de alterar os valores do evento.' using errcode = 'P0409';
    end if;
  end loop;
  return new;
end $$;
create trigger finance_check_calendar before update of earnings, fuel, food, lodging, extras, workflow
on public.calendar_events for each row execute function public.finance_check_calendar();

commit;
