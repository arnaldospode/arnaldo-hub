begin;

-- One row per Fotto order. Buyer data is never stored.
create table public.fotto_sales (
  user_id uuid not null references auth.users(id) on delete cascade,
  order_id text not null check (order_id ~ '^[A-Za-z0-9-]{4,40}$'),
  event_key text not null check (length(event_key) between 1 and 200),
  event_name text not null check (length(btrim(event_name)) between 1 and 160),
  paid_on date not null,
  gross bigint not null check (gross between 0 and 9000000000),
  net bigint not null check (net between 0 and gross),
  photos integer not null default 0 check (photos between 0 and 100000),
  paid boolean not null,
  primary key (user_id, order_id)
);
create index fotto_sales_group on public.fotto_sales (user_id, event_key, paid_on);
alter table public.fotto_sales enable row level security;
revoke all on public.fotto_sales from public, anon, authenticated;
grant select, insert, update, delete on public.fotto_sales to authenticated;
create policy fotto_sales_owner on public.fotto_sales for all to authenticated
  using (user_id = (select auth.uid()) and (select public.radar_member()))
  with check (user_id = (select auth.uid()) and (select public.radar_member()));

-- Saves a batch of orders and rebuilds one finance entry per event and month.
-- Totals always come from the stored orders, so repeated or partial files are safe.
create function public.fotto_import(orders jsonb, received boolean) returns integer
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
        (select case when count(*) = 1 then (array_agg(e.id))[1] end from public.calendar_events e
          where e.user_id = owner and lower(btrim(e.title)) = lower(btrim(sums.title))),
        series_id, jsonb_build_object('source', 'fotto', 'orders', sums.orders, 'photos', sums.photos))
      returning id into entry;
    else
      update public.finance_entries set gross = sums.gross, fee = sums.gross - sums.net, competence = sums.last_day, due = sums.last_day,
        details = details || jsonb_build_object('source', 'fotto', 'orders', sums.orders, 'photos', sums.photos)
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
revoke all on function public.fotto_import(jsonb, boolean) from public, anon;
grant execute on function public.fotto_import(jsonb, boolean) to authenticated;

create function public.fotto_undo() returns integer
language plpgsql security invoker set search_path = '' as $$
declare removed integer;
begin
  delete from public.finance_entries where user_id = (select auth.uid()) and details->>'source' = 'fotto';
  get diagnostics removed = row_count;
  delete from public.fotto_sales where user_id = (select auth.uid());
  return removed;
end $$;
revoke all on function public.fotto_undo() from public, anon;
grant execute on function public.fotto_undo() to authenticated;

commit;
