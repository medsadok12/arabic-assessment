-- Owner-only teaching archive. No anon/authenticated Data API access.
-- The app's server verifies the signed-in user, role and matching owner_id.
create table public.owner_study_items (
 owner_id uuid not null references auth.users(id) on delete cascade,
 slug text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,78}$'),
 kind text not null check (kind in ('lesson','link')),
 title text not null check (length(btrim(title)) between 1 and 120),
 description text not null default '' check (length(description)<=300),
 link_url text,
 ready boolean not null default false,
 created_at timestamptz not null default now(),
 primary key (owner_id, slug),
 constraint item_type check (
   (kind='lesson' and link_url is null) or
   (kind='link' and link_url is not null and length(link_url)<=2048 and link_url like 'https://%')
 )
);
create table public.owner_study_assets (
 owner_id uuid not null,
 slug text not null,
 file_path text not null check (length(file_path) between 1 and 140),
 content_b64 text not null,
 primary key (owner_id, slug, file_path),
 foreign key(owner_id,slug) references public.owner_study_items(owner_id,slug) on delete cascade
);
alter table public.owner_study_items enable row level security;
alter table public.owner_study_assets enable row level security;
revoke all on table public.owner_study_items, public.owner_study_assets from public, anon, authenticated;
grant select, insert, delete on table public.owner_study_items to service_role;
grant select on table public.owner_study_assets to service_role;
notify pgrst, 'reload schema';
