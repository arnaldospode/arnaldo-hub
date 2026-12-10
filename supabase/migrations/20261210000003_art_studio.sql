begin;

create table public.art_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 100),
  document jsonb not null check (jsonb_typeof(document) = 'object' and octet_length(document::text) <= 350000),
  revision integer not null default 0 check (revision >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index art_projects_owner on public.art_projects (user_id, updated_at desc);

create table public.art_identities (
  user_id uuid primary key references auth.users(id) on delete cascade,
  settings jsonb not null check (jsonb_typeof(settings) = 'object' and octet_length(settings::text) <= 20000)
);

create table public.art_assets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  path text not null unique check (split_part(path, '/', 1) = user_id::text),
  name text not null check (char_length(btrim(name)) between 1 and 160),
  kind text not null check (kind in ('photo','logo')),
  created_at timestamptz not null default now()
);
create index art_assets_owner on public.art_assets (user_id, created_at desc);

alter table public.art_projects enable row level security;
alter table public.art_identities enable row level security;
alter table public.art_assets enable row level security;

revoke all on public.art_projects, public.art_identities, public.art_assets from public, anon, authenticated;
grant select, insert, update, delete on public.art_projects, public.art_identities, public.art_assets to authenticated;

create policy art_projects_owner on public.art_projects to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check ((select auth.uid()) = user_id and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);
create policy art_identities_owner on public.art_identities to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check ((select auth.uid()) = user_id and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);
create policy art_assets_owner on public.art_assets to authenticated
  using ((select auth.uid()) = user_id and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check ((select auth.uid()) = user_id and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('art-studio', 'art-studio', false, 2500000, array['image/jpeg','image/png','image/webp']);

create policy art_studio_assets_owner on storage.objects to authenticated
  using (bucket_id = 'art-studio' and (storage.foldername(name))[1] = (select auth.uid())::text and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb)
  with check (bucket_id = 'art-studio' and (storage.foldername(name))[1] = (select auth.uid())::text and (select auth.jwt() -> 'app_metadata' -> 'hub_access') = 'true'::jsonb and (select auth.jwt() -> 'is_anonymous') is distinct from 'true'::jsonb);

commit;
