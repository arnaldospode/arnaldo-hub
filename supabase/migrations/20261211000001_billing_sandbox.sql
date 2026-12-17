begin;

create table public.billing_configuration (
  singleton boolean primary key default true check(singleton),
  trial_days integer not null default 7 check(trial_days between 0 and 90),
  grace_days integer not null default 0 check(grace_days between 0 and 30),
  price_cents integer not null default 1999 check(price_cents between 500 and 1000000)
);
insert into public.billing_configuration default values;

create table public.billing_trials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  expires_at timestamptz not null check(expires_at >= started_at)
);

create table public.billing_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  checkout_id text unique,
  provider_subscription text unique,
  price_cents integer not null check(price_cents > 0),
  created_at timestamptz not null default now(),
  checkout_expires_at timestamptz not null,
  cancelled_at timestamptz
);
create unique index billing_one_open_subscription on public.billing_subscriptions(user_id) where cancelled_at is null;

create table public.billing_payments (
  provider_id text primary key,
  subscription_id uuid not null references public.billing_subscriptions(id) on delete cascade,
  amount_cents integer not null check(amount_cents > 0),
  net_cents integer check(net_cents >= 0),
  status text not null,
  due_date date not null,
  paid_at date,
  receipt_url text,
  updated_at timestamptz not null default now()
);
create index billing_payments_subscription on public.billing_payments(subscription_id,due_date desc);

create table public.billing_webhook_events (
  provider_event text primary key,
  received_at timestamptz not null default now()
);

alter table public.billing_configuration enable row level security;
alter table public.billing_trials enable row level security;
alter table public.billing_subscriptions enable row level security;
alter table public.billing_payments enable row level security;
alter table public.billing_webhook_events enable row level security;

revoke all on public.billing_configuration, public.billing_trials, public.billing_subscriptions, public.billing_payments, public.billing_webhook_events from public, anon, authenticated;
grant select on public.billing_trials, public.billing_subscriptions, public.billing_payments to authenticated;
grant select,insert,update,delete on public.billing_configuration,public.billing_trials,public.billing_subscriptions,public.billing_payments,public.billing_webhook_events to service_role;

create policy billing_trial_owner on public.billing_trials for select to authenticated using (
  user_id=(select auth.uid()) and (select public.radar_member())
);
create policy billing_subscription_owner on public.billing_subscriptions for select to authenticated using (
  user_id=(select auth.uid()) and (select public.radar_member())
);
create policy billing_payment_owner on public.billing_payments for select to authenticated using (
  exists(select 1 from public.billing_subscriptions s where s.id=subscription_id and s.user_id=(select auth.uid()))
);

create function public.billing_sync_payment(event_key text, checkout_key text, subscription_key text, payment jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare
  target public.billing_subscriptions;
  entry public.billing_payments;
begin
  entry := jsonb_populate_record(null::public.billing_payments,payment);
  select * into target from public.billing_subscriptions
    where provider_subscription=subscription_key or checkout_id=checkout_key
    order by (provider_subscription=subscription_key) desc nulls last limit 1 for update;
  if not found or subscription_key is null
    or (target.provider_subscription is not null and target.provider_subscription<>subscription_key)
    or entry.amount_cents<>target.price_cents then return false; end if;

  insert into public.billing_webhook_events(provider_event) values(event_key) on conflict do nothing;
  if not found then return true; end if;

  update public.billing_subscriptions set provider_subscription=subscription_key where id=target.id and provider_subscription is null;
  insert into public.billing_payments(provider_id,subscription_id,amount_cents,net_cents,status,due_date,paid_at,receipt_url,updated_at)
  values(entry.provider_id,target.id,entry.amount_cents,entry.net_cents,entry.status,entry.due_date,entry.paid_at,entry.receipt_url,coalesce(entry.updated_at,now()))
  on conflict(provider_id) do update set net_cents=excluded.net_cents,status=excluded.status,
    due_date=excluded.due_date,paid_at=excluded.paid_at,receipt_url=excluded.receipt_url,updated_at=excluded.updated_at
    where public.billing_payments.subscription_id=excluded.subscription_id
      and public.billing_payments.updated_at<=excluded.updated_at
      and not (public.billing_payments.status in ('RECEIVED','CONFIRMED')
               and excluded.status in ('PENDING','OVERDUE','REFUSED'));
  return true;
end $$;

revoke all on function public.billing_sync_payment(text,text,text,jsonb) from public, anon, authenticated;
grant execute on function public.billing_sync_payment(text,text,text,jsonb) to service_role;

commit;
