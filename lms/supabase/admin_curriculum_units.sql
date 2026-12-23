-- Administrative index only. The games, audio and progress stay with their original lessons.
create table public.admin_curriculum_units (
  level_no smallint not null check (level_no > 0),
  unit_no smallint not null check (unit_no > 0),
  title text not null check (length(trim(title)) between 1 and 100),
  site_url text not null check (site_url ~ '^https://[a-z0-9-]+[.]glossyhill18[.]chatgpt[.]site/$'),
  restricted boolean not null default true,
  cover_webp text not null check (length(cover_webp) between 16 and 200000),
  lessons jsonb not null check (jsonb_typeof(lessons) = 'array' and jsonb_array_length(lessons) between 1 and 28),
  primary key(level_no, unit_no)
);
alter table public.admin_curriculum_units enable row level security;
revoke all on table public.admin_curriculum_units from public, anon, authenticated, service_role;
grant select on table public.admin_curriculum_units to service_role;
comment on table public.admin_curriculum_units is 'Read-only course finder for authenticated academy administrators. No student records.';
notify pgrst, 'reload schema';
