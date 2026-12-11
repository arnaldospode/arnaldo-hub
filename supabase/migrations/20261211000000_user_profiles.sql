begin;

create table public.hub_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (length(trim(full_name)) between 1 and 120),
  business_name text not null default '' check (length(business_name) <= 120),
  contact_email text not null default '' check (length(contact_email) <= 254),
  phone text not null default '' check (length(phone) <= 40),
  city text not null default '' check (length(city) <= 100),
  state text not null default '' check (state in ('','AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RO','RR','RS','SC','SP','SE','TO')),
  instagram text not null default '' check (length(instagram) <= 30),
  website text not null default '' check (length(website) <= 300),
  bio text not null default '' check (length(bio) <= 600),
  avatar_id uuid,
  revision uuid not null default gen_random_uuid()
);

alter table public.hub_profiles enable row level security;
revoke all on public.hub_profiles from public, anon, authenticated;
grant select, insert, update on public.hub_profiles to authenticated;
create policy hub_profiles_owner on public.hub_profiles for all to authenticated
  using (user_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check (user_id = (select auth.uid())
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hub-avatars', 'hub-avatars', false, 300000, array['image/jpeg']);

create policy hub_avatar_owner on storage.objects for all to authenticated
  using (bucket_id = 'hub-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check (bucket_id = 'hub-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$'
    and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb
    and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);

commit;
