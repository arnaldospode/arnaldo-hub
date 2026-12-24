begin;

-- The sale of a cancelled event leaves the totals. If part of it was already
-- received, only that amount remains. Expenses are kept: they were spent.
create or replace view public.finance_ledger with (security_invoker = true) as
select f.id::text id, f.user_id, f.kind, f.description, f.category, f.subcategory,
  f.gross, f.fee, f.competence, f.due, f.state, f.method,
  coalesce(nullif(f.platform, ''), e.platform, '') platform,
  f.notes, f.attachment, f.account_id, f.to_account_id, f.event_id, f.series, f.occurrence, f.occurrences, f.details,
  null::text calendar_field, coalesce(e.sport, '') sport, coalesce(e.city, '') city
from public.finance_entries f left join public.calendar_events e on e.user_id = f.user_id and e.id = f.event_id
union all
select e.id::text || ':' || item.field, e.user_id, item.kind, e.title || ' · ' || item.label, item.category, '',
  case when item.voided and received.amount > 0 then received.amount else item.amount end,
  case when item.voided and received.amount > 0 then 0::bigint else item.fee end,
  e.event_date, e.event_date,
  case when item.voided and received.amount = 0 then 'cancelado' else 'pendente' end, '', e.platform, '', null,
  null::uuid, null::uuid, e.id, null::uuid, 1, 1, '{}'::jsonb, item.field, e.sport, e.city
from public.calendar_events e
cross join lateral (
  select coalesce(sum(p.amount), 0)::bigint amount from public.finance_payments p
  where e.status = 'cancelado' and p.user_id = e.user_id and p.event_id = e.id and p.calendar_field = 'earnings'
) received
cross join lateral (
  select entry.*, e.status = 'cancelado' and entry.field = 'earnings' voided from (
  values
    ('earnings','receita','Venda de fotografias','Receita',e.earnings::bigint,case when (e.workflow #>> '{performance,commission}') ~ '^[0-9]{1,10}$' then (e.workflow #>> '{performance,commission}')::bigint else 0 end),
    ('fuel','despesa','Combustível','Combustível',e.fuel::bigint,0::bigint),
    ('food','despesa','Alimentação','Alimentação',e.food::bigint,0::bigint),
    ('lodging','despesa','Hospedagem','Hospedagem',e.lodging::bigint,0::bigint)
  union all
  select 'extra:' || (extra.ordinal-1), 'despesa', 'Outras despesas', extra.value->>'label',
    (extra.value->>'amount')::bigint, 0::bigint
  from jsonb_array_elements(e.extras) with ordinality as extra(value,ordinal)
) entry(field,kind,category,label,amount,fee)
) item
where item.amount <> 0 or item.fee <> 0;

commit;
