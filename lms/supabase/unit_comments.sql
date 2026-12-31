-- Apply as the database owner. Only the two server RPCs may access this archive.
begin;

create table if not exists public.unit_comments (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null,
  author text not null check (char_length(author) between 1 and 100 and author !~ '[<>@[:cntrl:]]'),
  request_id uuid not null,
  unit smallint not null check (unit between 1 and 9),
  lesson smallint not null check (lesson between 1 and 28),
  kind text not null,
  part smallint not null,
  exercise smallint not null,
  step smallint not null,
  body text not null check (char_length(body) between 1 and 2000 and body ~ '[^[:space:]]' and body !~ '[<>]'),
  created_at timestamptz not null default clock_timestamp(),
  unique (author_id, request_id),
  -- The server also checks the exact lesson and exercise against the release catalog.
  check (
       (kind = 'lesson' and part = 0 and exercise = 0 and step = 0)
    or (kind = 'paper' and unit = 2 and lesson between 5 and 7 and part = 0 and exercise = 0 and step between 1 and 4)
    or (kind = 'exercise' and part between 1 and 4 and exercise > 0 and step = 0)
    or (kind = 'practice' and part = 0 and exercise = 0 and step >= 0)
  )
);

alter table public.unit_comments enable row level security;
revoke all on public.unit_comments from public, anon, authenticated, service_role;

create index if not exists unit_comments_recent on public.unit_comments (created_at desc, id desc);
create index if not exists unit_comments_author on public.unit_comments (author_id, created_at desc, id desc);
create index if not exists unit_comments_target
  on public.unit_comments (unit, lesson, kind, part, exercise, step, created_at desc, id desc);

-- Both the name snapshot and UUID come from the verified session on the server.
-- A lost response can be retried without duplicating or modifying the original.
create or replace function public.unit_comments_append(
  p_author_id uuid, p_author text, p_request_id uuid,
  p_unit integer, p_lesson integer, p_kind text, p_part integer,
  p_exercise integer, p_step integer, p_body text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  saved public.unit_comments%rowtype;
begin
  insert into public.unit_comments (author_id, author, request_id, unit, lesson, kind, part, exercise, step, body)
  values (p_author_id, p_author, p_request_id, p_unit, p_lesson, p_kind, p_part, p_exercise, p_step, p_body)
  on conflict (author_id, request_id) do nothing
  returning * into saved;

  if not found then
    select * into strict saved from public.unit_comments
    where author_id = p_author_id and request_id = p_request_id;
    if (saved.unit, saved.lesson, saved.kind, saved.part, saved.exercise, saved.step, saved.body)
       is distinct from (p_unit, p_lesson, p_kind, p_part, p_exercise, p_step, p_body) then
      raise exception 'Request ID already assigned' using errcode = '23505';
    end if;
  end if;
  return to_jsonb(saved) - 'author_id' - 'request_id';
end;
$$;

-- The browser cannot call this function. The server supplies the role and reader.
-- Use an opaque UUID cursor. Equal timestamps stay ordered, and a foreign cursor
-- cannot be used by a teacher to locate another account's entry.
create or replace function public.unit_comments_page(
  p_reader_id uuid, p_admin boolean, p_unit integer, p_lesson integer,
  p_kind text, p_part integer, p_exercise integer, p_step integer,
  p_search text, p_cursor uuid, p_limit integer
) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(jsonb_agg(page order by page.created_at desc, page.id desc), '[]'::jsonb)
  from (
    select c.id, c.unit, c.lesson, c.kind, c.part, c.exercise, c.step, c.body, c.author, c.created_at
    from public.unit_comments c
    where p_reader_id is not null and (p_admin is true or c.author_id = p_reader_id)
      and (p_unit is null or c.unit = p_unit)
      and (p_lesson is null or c.lesson = p_lesson)
      and (p_kind is null or
           (c.kind, c.part, c.exercise, c.step) = (p_kind, p_part, p_exercise, p_step))
      and (p_search = '' or strpos(lower(c.body), lower(p_search)) > 0
                         or strpos(lower(c.author), lower(p_search)) > 0)
      and (p_cursor is null or (c.created_at, c.id) < (
        select prior.created_at, prior.id from public.unit_comments prior
        where prior.id = p_cursor and (p_admin is true or prior.author_id = p_reader_id)
      ))
    order by c.created_at desc, c.id desc
    limit least(greatest(p_limit, 1), 26)
  ) page;
$$;

revoke all on function public.unit_comments_append(uuid,text,uuid,integer,integer,text,integer,integer,integer,text)
  from public, anon, authenticated, service_role;
revoke all on function public.unit_comments_page(uuid,boolean,integer,integer,text,integer,integer,integer,text,uuid,integer)
  from public, anon, authenticated, service_role;
grant execute on function public.unit_comments_append(uuid,text,uuid,integer,integer,text,integer,integer,integer,text)
  to service_role;
grant execute on function public.unit_comments_page(uuid,boolean,integer,integer,text,integer,integer,integer,text,uuid,integer)
  to service_role;

notify pgrst, 'reload schema';
commit;
