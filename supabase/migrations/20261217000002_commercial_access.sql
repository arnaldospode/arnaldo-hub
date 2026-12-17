begin;

alter table public.billing_configuration alter column price_cents set default 1990;
update public.billing_configuration set price_cents = 1990;
alter table public.billing_configuration
  add column signup_enabled boolean not null default false,
  add column terms_version text,
  add column terms_url text,
  add column privacy_url text;

create table public.billing_enrollments (
  user_id uuid primary key references auth.users(id) on delete cascade,
  terms_version text not null,
  terms_url text not null,
  privacy_url text not null,
  accepted_at timestamptz not null default now()
);
alter table public.billing_enrollments enable row level security;
revoke all on public.billing_enrollments from public, anon, authenticated;

-- Capture consent only from the initial Auth registration. Later user metadata edits cannot enroll or extend an account.
create function public.billing_capture_signup() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  consent jsonb := new.raw_user_meta_data->'hub_consent';
  configuration public.billing_configuration;

begin
  select * into configuration from public.billing_configuration;
  if new.email is not null and not coalesce(new.is_anonymous,false)
    and configuration.signup_enabled
    and consent->>'version' = configuration.terms_version
    and consent->>'terms' = configuration.terms_url
    and consent->>'privacy' = configuration.privacy_url
  then
    insert into public.billing_enrollments(user_id,terms_version,terms_url,privacy_url)
    values(new.id,consent->>'version',consent->>'terms',consent->>'privacy');
  end if;
  return new;
end $$;

-- Confirmation timestamps come from Auth. A unique user ID prevents a second trial.
create function public.billing_confirm_signup() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.email_confirmed_at is not null and not coalesce(new.is_anonymous,false) then
    insert into public.billing_trials(user_id,started_at,expires_at)
    select new.id,new.email_confirmed_at,new.email_confirmed_at + interval '168 hours'
    where exists(select 1 from public.billing_enrollments where user_id=new.id)
    on conflict(user_id) do nothing;
  end if;
  return new;
end $$;

revoke all on function public.billing_capture_signup(),public.billing_confirm_signup() from public,anon,authenticated;
create trigger hub_billing_capture after insert on auth.users for each row execute function public.billing_capture_signup();
create trigger hub_billing_confirm after update of email_confirmed_at on auth.users for each row execute function public.billing_confirm_signup();

create function public.hub_account_access() returns jsonb
language sql stable security definer set search_path='' as $$
  with account as (
    select u.id, u.email_confirmed_at, exists(select 1 from public.billing_enrollments e where e.user_id=u.id) enrolled,
      coalesce(u.raw_app_meta_data->'hub_access'='true'::jsonb,false)
      or coalesce(u.raw_app_meta_data->'hub_admin'='true'::jsonb,false)
      or coalesce(u.raw_app_meta_data->'billing_free_access'='true'::jsonb,false) privileged
    from auth.users u where u.id=(select auth.uid()) and not coalesce(u.is_anonymous,false)
  ), state as (
    select a.privileged, (a.enrolled and a.email_confirmed_at is not null and t.user_id is not null) registered, t.expires_at,
      exists (
        select 1 from public.billing_subscriptions s join public.billing_payments p on p.subscription_id=s.id
        where s.user_id=a.id and p.status in ('CONFIRMED','RECEIVED')
          and (p.due_date + interval '1 month')::date > (now() at time zone 'America/Sao_Paulo')::date
      ) paid
    from account a left join public.billing_trials t on t.user_id=a.id
  )
  select coalesce((select jsonb_build_object(
    'account',privileged or registered, 'access',privileged or (registered and (paid or coalesce(expires_at>now(),false))),
    'trialEndsAt',expires_at,'privileged',privileged,'paid',paid
  ) from state), '{"account":false,"access":false}'::jsonb);
$$;
revoke all on function public.hub_account_access() from public,anon;
grant execute on function public.hub_account_access() to authenticated;

create or replace function public.radar_member() returns boolean language sql stable set search_path='' as $$
  select coalesce((public.hub_account_access()->>'access')::boolean,false)
$$;

-- The same ownership rules remain in force for trial and paid members.
do $$
declare p record;
begin
  for p in select * from (values
    ('calendar_events','calendar_events_owner'),
    ('finance_accounts','own_finance_rows'), ('finance_entries','own_finance_rows'),
    ('finance_payments','own_finance_rows'), ('finance_settings','own_finance_rows'),
    ('art_projects','art_projects_owner'), ('art_identities','art_identities_owner'),
    ('art_assets','art_assets_owner'), ('hub_profiles','hub_profiles_owner'),
    ('event_simulations','event_simulations_owner'),
    ('event_calculator_preferences','event_calculator_preferences_owner')
  ) as policies(table_name,policy_name)
  loop
    execute format('alter policy %I on public.%I
      using (user_id=(select auth.uid()) and (select public.radar_member()))
      with check (user_id=(select auth.uid()) and (select public.radar_member()))',p.policy_name,p.table_name);
  end loop;
end $$;

alter policy finance_receipts_owner on storage.objects
  using (bucket_id='finance-receipts' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.radar_member()))
  with check (bucket_id='finance-receipts' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.radar_member()));
alter policy art_studio_assets_owner on storage.objects
  using (bucket_id='art-studio' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.radar_member()))
  with check (bucket_id='art-studio' and (storage.foldername(name))[1]=(select auth.uid())::text and (select public.radar_member()));
alter policy hub_avatar_owner on storage.objects
  using (bucket_id='hub-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and (select public.radar_member()))
  with check (bucket_id='hub-avatars' and (storage.foldername(name))[1]=(select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$' and (select public.radar_member()));

-- Billing remains visible to expired account owners. Writes stay restricted to the billing service.
alter policy billing_trial_owner on public.billing_trials
  using (user_id=(select auth.uid()) and (select (public.hub_account_access()->>'account')::boolean));
alter policy billing_subscription_owner on public.billing_subscriptions
  using (user_id=(select auth.uid()) and (select (public.hub_account_access()->>'account')::boolean));

commit;
