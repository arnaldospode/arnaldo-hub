begin;

-- Marks events created from Fotto sales, so the creation can be undone.
alter table public.calendar_events add column origin text check (origin in ('fotto'));

-- Entries remember their Fotto event, so later sales reach the same Calendar event.
update public.finance_entries e set details = e.details || jsonb_build_object('key', s.event_key)
from (select distinct user_id, event_key, date_trunc('month', paid_on)::date first_day from public.fotto_sales) s
where e.user_id = s.user_id and e.details->>'source' = 'fotto'
  and e.series = md5(s.user_id::text || ':fotto:' || s.event_key || ':' || s.first_day)::uuid;

create or replace function public.fotto_import(orders jsonb, received boolean) returns integer
language plpgsql security invoker set search_path = '' as $$
declare
  owner uuid := (select auth.uid());
  bucket record; sums record; entry uuid; series_id uuid; payment_id uuid; settled bigint; total integer := 0;
begin
  if owner is null or jsonb_typeof(orders) <> 'array' or jsonb_array_length(orders) > 1000 then
    raise exception 'Importação inválida.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text || ':fotto', 0));
  insert into public.fotto_sales (user_id, order_id, event_key, event_name, paid_on, gross, net, photos, paid)
  select distinct on (o.order_id) owner, o.order_id, o.event_key, o.event_name, o.paid_on, o.gross, o.net, o.photos, o.paid
  from jsonb_to_recordset(orders) as o(order_id text, event_key text, event_name text, paid_on date,
    gross bigint, net bigint, photos integer, paid boolean)
  on conflict (user_id, order_id) do update set event_key = excluded.event_key, event_name = excluded.event_name,
    paid_on = excluded.paid_on, gross = excluded.gross, net = excluded.net, photos = excluded.photos, paid = excluded.paid;

  for bucket in
    select distinct o.event_key, date_trunc('month', o.paid_on)::date first_day
    from jsonb_to_recordset(orders) as o(event_key text, paid_on date)
  loop
    select coalesce(sum(s.gross), 0)::bigint gross, coalesce(sum(s.net), 0)::bigint net, coalesce(sum(s.photos), 0) photos,
      count(*) orders, max(s.paid_on) last_day, max(s.event_name) title into sums
    from public.fotto_sales s
    where s.user_id = owner and s.event_key = bucket.event_key and s.paid and s.net > 0
      and s.paid_on >= bucket.first_day and s.paid_on < (bucket.first_day + interval '1 month')::date;
    series_id := md5(owner::text || ':fotto:' || bucket.event_key || ':' || bucket.first_day)::uuid;
    payment_id := md5(series_id::text || ':payment')::uuid;
    select id into entry from public.finance_entries
      where user_id = owner and series = series_id and occurrence = 1 for update;
    delete from public.finance_payments where user_id = owner and id = payment_id;
    if sums.orders = 0 then
      delete from public.finance_entries where user_id = owner and id = entry;
      continue;
    end if;
    if entry is null then
      insert into public.finance_entries (user_id, kind, description, category, gross, fee, competence, due, platform, event_id, series, details)
      values (owner, 'receita', 'Fotto · ' || sums.title, 'Venda de fotografias', sums.gross, sums.gross - sums.net,
        sums.last_day, sums.last_day, 'Fotto',
        coalesce(
          (select f.event_id from public.finance_entries f where f.user_id = owner and f.details->>'source' = 'fotto'
            and f.details->>'key' = bucket.event_key and f.event_id is not null limit 1),
          (select case when count(*) = 1 then (array_agg(e.id))[1] end from public.calendar_events e
            where e.user_id = owner and lower(btrim(e.title)) = lower(btrim(sums.title)))),
        series_id, jsonb_build_object('source', 'fotto', 'key', bucket.event_key, 'orders', sums.orders, 'photos', sums.photos))
      returning id into entry;
    else
      update public.finance_entries set gross = sums.gross, fee = sums.gross - sums.net, competence = sums.last_day, due = sums.last_day,
        details = details || jsonb_build_object('source', 'fotto', 'key', bucket.event_key, 'orders', sums.orders, 'photos', sums.photos)
      where user_id = owner and id = entry;
    end if;
    select coalesce(sum(amount), 0) into settled from public.finance_payments where user_id = owner and entry_id = entry;
    if received and sums.net > settled then
      insert into public.finance_payments (id, user_id, entry_id, amount, paid_on)
      values (payment_id, owner, entry, sums.net - settled, sums.last_day);
    end if;
    total := total + 1;
  end loop;
  return total;
end $$;
-- Fotto events whose sales are not linked to the Calendar yet.
create function public.fotto_unlinked() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', g.event_key, 'name', g.name, 'date', g.first_day, 'net', g.net, 'orders', g.orders)
    order by g.first_day, g.event_key), '[]'::jsonb)
  from (
    select s.event_key, max(s.event_name) name, min(s.paid_on) first_day, sum(s.net) net, count(*) orders
    from public.fotto_sales s
    where s.user_id = (select auth.uid()) and s.paid and s.net > 0
      and exists (select 1 from public.finance_entries e where e.user_id = s.user_id and e.details->>'source' = 'fotto'
        and e.details->>'key' = s.event_key and e.event_id is null)
    group by s.event_key
  ) g
$$;
revoke all on function public.fotto_unlinked() from public, anon;
grant execute on function public.fotto_unlinked() to authenticated;

-- Creates past events and links the sales already imported. Amounts stay in the
-- Financeiro entries, so nothing is counted twice.
create function public.fotto_create_events(items jsonb) returns integer
language plpgsql security invoker set search_path = '' as $$
declare owner uuid := (select auth.uid()); item jsonb; created uuid; total integer := 0;
begin
  if owner is null or jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then
    raise exception 'Lista inválida.';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text || ':fotto', 0));
  for item in select value from jsonb_array_elements(items) loop
    if not exists (select 1 from public.finance_entries where user_id = owner and event_id is null
      and details->>'source' = 'fotto' and item->'keys' ? (details->>'key')) then continue; end if;
    insert into public.calendar_events (user_id, title, sport, event_date, platform, status, notes, origin)
    values (owner, item->>'title', item->>'sport', (item->>'date')::date, 'Fotto', 'finalizado',
      'Criado a partir das vendas do Fotto. A data é a da primeira venda e pode variar um dia.', 'fotto')
    returning id into created;
    update public.finance_entries set event_id = created where user_id = owner and event_id is null
      and details->>'source' = 'fotto' and item->'keys' ? (details->>'key');
    total := total + 1;
  end loop;
  return total;
end $$;
revoke all on function public.fotto_create_events(jsonb) from public, anon;
grant execute on function public.fotto_create_events(jsonb) to authenticated;

-- Sales remain in the Financeiro when the created events are removed.
create function public.fotto_undo_events() returns integer
language plpgsql security invoker set search_path = '' as $$
declare removed integer;
begin
  delete from public.calendar_events where user_id = (select auth.uid()) and origin = 'fotto';
  get diagnostics removed = row_count;
  return removed;
end $$;
revoke all on function public.fotto_undo_events() from public, anon;
grant execute on function public.fotto_undo_events() to authenticated;

commit;
