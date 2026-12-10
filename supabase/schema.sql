-- The Autism Family Table shared board schema for Supabase.
-- Run once in the Supabase SQL editor (or with `supabase db query -f`).
-- Visitors use only the publishable (anon) key from the browser.
-- They can read visible posts, replies, jobs, and business listings, and add new ones.
-- They cannot edit or delete anything, and they cannot read contact messages.
-- Moderation happens in the Supabase dashboard: set hidden = true on a row to take it down.
-- Never put a secret or service_role key in the website.

begin;

create extension if not exists pgcrypto;

-- A private schema the Data API does not expose. Holds the spam throttle.
create schema if not exists am_private;
revoke all on schema am_private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Shared privacy check: no Social Security numbers and no long ID or card numbers.
-- Mirrors the check the website runs before it sends anything.
-- ---------------------------------------------------------------------------
create or replace function am_private.privacy_ok(t text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select t is null
      or (t !~ '\m\d{3}-\d{2}-\d{4}\M' and t !~ '\m\d{13,16}\M');
$$;

create or replace function am_private.no_cure_talk(t text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select t is null or t !~* '(cure autism|autism cure|recover your child)';
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  author text not null check (char_length(btrim(author)) between 2 and 40),
  title text not null check (char_length(btrim(title)) between 8 and 120),
  category text not null default 'practical'
    check (category in ('practical','school','siblings','adults','wins','privacy','start-here')),
  body text not null check (char_length(btrim(body)) between 20 and 2000),
  hidden boolean not null default false,
  constraint posts_privacy check (am_private.privacy_ok(title) and am_private.privacy_ok(body) and am_private.privacy_ok(author))
);

create table if not exists public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  created_at timestamptz not null default now(),
  author text not null check (char_length(btrim(author)) between 2 and 40),
  body text not null check (char_length(btrim(body)) between 2 and 600),
  hidden boolean not null default false,
  constraint replies_privacy check (am_private.privacy_ok(body) and am_private.privacy_ok(author))
);
create index if not exists replies_post_id_idx on public.replies(post_id);

create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  author text not null check (char_length(btrim(author)) between 2 and 40),
  title text not null check (char_length(btrim(title)) between 3 and 120),
  state text not null check (char_length(state) between 2 and 40),
  city text not null default '' check (char_length(city) <= 60),
  job_type text not null default 'Full-time'
    check (job_type in ('Full-time','Part-time','Flexible hours','Remote','Contract','Apprenticeship','Volunteer')),
  who text not null default 'Open to anyone'
    check (who in ('Open to anyone','Autistic adults','Family caregivers','Siblings','Experience with autism welcome')),
  body text not null check (char_length(btrim(body)) between 20 and 2000),
  contact text not null default '' check (char_length(contact) <= 160),
  hidden boolean not null default false,
  constraint jobs_privacy check (
    am_private.privacy_ok(title) and am_private.privacy_ok(body) and am_private.privacy_ok(contact)
    and am_private.privacy_ok(city) and am_private.privacy_ok(author)
  ),
  constraint jobs_no_cure check (am_private.no_cure_talk(title) and am_private.no_cure_talk(body))
);

create table if not exists public.businesses (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  author text not null check (char_length(btrim(author)) between 2 and 40),
  name text not null check (char_length(btrim(name)) between 3 and 120),
  state text not null check (char_length(state) between 2 and 40),
  city text not null default '' check (char_length(city) <= 60),
  category text not null check (char_length(category) between 2 and 60),
  body text not null check (char_length(btrim(body)) between 20 and 2000),
  contact text not null default '' check (char_length(contact) <= 160),
  website text not null default '' check (char_length(website) <= 200 and (website = '' or website ~* '^https?://[^\s<>"]+$')),
  phone text not null default '' check (char_length(phone) <= 40),
  hidden boolean not null default false,
  constraint businesses_privacy check (
    am_private.privacy_ok(name) and am_private.privacy_ok(body) and am_private.privacy_ok(contact)
    and am_private.privacy_ok(city) and am_private.privacy_ok(author)
  ),
  constraint businesses_no_cure check (am_private.no_cure_talk(name) and am_private.no_cure_talk(body))
);

create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null default '' check (char_length(name) <= 80),
  email text not null default '' check (char_length(email) <= 120 and (email = '' or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')),
  topic text not null check (char_length(topic) between 2 and 80),
  message text not null check (char_length(btrim(message)) between 10 and 4000),
  handled boolean not null default false,
  constraint contact_privacy check (am_private.privacy_ok(message))
);

-- ---------------------------------------------------------------------------
-- Spam throttle: a cap on how many rows the whole public can add per window,
-- plus a block on exact repeats. Counts every row, hidden or not, so it runs
-- as the table owner from the private schema. Trigger functions cannot be
-- called through the Data API.
-- ---------------------------------------------------------------------------
create or replace function am_private.throttle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  recent int;
  cap int;
  win interval;
  dupes int;
begin
  if tg_table_name = 'contact_messages' then
    cap := 20; win := interval '1 hour';
  elsif tg_table_name = 'replies' then
    cap := 60; win := interval '10 minutes';
  else
    cap := 30; win := interval '10 minutes';
  end if;

  execute format('select count(*) from public.%I where created_at > now() - $1', tg_table_name)
    into recent using win;
  if recent >= cap then
    raise exception 'The board is busy. Please try again in a few minutes.' using errcode = 'P0001';
  end if;

  if tg_table_name = 'contact_messages' then
    select count(*) into dupes from public.contact_messages
      where message = new.message and created_at > now() - interval '1 day';
  elsif tg_table_name = 'replies' then
    select count(*) into dupes from public.replies
      where body = new.body and post_id = new.post_id and created_at > now() - interval '1 day';
  else
    execute format('select count(*) from public.%I where body = $1 and created_at > now() - interval ''1 day''', tg_table_name)
      into dupes using new.body;
  end if;
  if dupes > 0 then
    raise exception 'That exact text was already sent today.' using errcode = 'P0001';
  end if;

  -- Server sets these, whatever the client sent.
  new.created_at := now();
  return new;
end;
$$;
revoke all on function am_private.throttle() from public, anon, authenticated;

drop trigger if exists posts_throttle on public.posts;
create trigger posts_throttle before insert on public.posts for each row execute function am_private.throttle();
drop trigger if exists replies_throttle on public.replies;
create trigger replies_throttle before insert on public.replies for each row execute function am_private.throttle();
drop trigger if exists jobs_throttle on public.jobs;
create trigger jobs_throttle before insert on public.jobs for each row execute function am_private.throttle();
drop trigger if exists businesses_throttle on public.businesses;
create trigger businesses_throttle before insert on public.businesses for each row execute function am_private.throttle();
drop trigger if exists contact_throttle on public.contact_messages;
create trigger contact_throttle before insert on public.contact_messages for each row execute function am_private.throttle();

-- The constraint helpers must be callable by the roles that insert.
grant usage on schema am_private to anon, authenticated;
grant execute on function am_private.privacy_ok(text) to anon, authenticated;
grant execute on function am_private.no_cure_talk(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.posts enable row level security;
alter table public.replies enable row level security;
alter table public.jobs enable row level security;
alter table public.businesses enable row level security;
alter table public.contact_messages enable row level security;

-- Start from nothing, then grant only what visitors need.
revoke all on public.posts, public.replies, public.jobs, public.businesses, public.contact_messages from anon, authenticated;

-- Read: visible rows only.
grant select on public.posts, public.replies, public.jobs, public.businesses to anon, authenticated;

-- Insert: only the columns a visitor fills in. id, created_at, hidden, and handled
-- are always set by the database, so a visitor cannot back-date, pin, or unhide a row.
grant insert (author, title, category, body) on public.posts to anon, authenticated;
grant insert (post_id, author, body) on public.replies to anon, authenticated;
grant insert (author, title, state, city, job_type, who, body, contact) on public.jobs to anon, authenticated;
grant insert (author, name, state, city, category, body, contact, website, phone) on public.businesses to anon, authenticated;
grant insert (name, email, topic, message) on public.contact_messages to anon, authenticated;
-- No update or delete grants for visitors on any table.

drop policy if exists "Anyone can read visible posts" on public.posts;
create policy "Anyone can read visible posts" on public.posts
  for select to anon, authenticated using (hidden = false);
drop policy if exists "Anyone can add a post" on public.posts;
create policy "Anyone can add a post" on public.posts
  for insert to anon, authenticated with check (hidden = false);

drop policy if exists "Anyone can read visible replies" on public.replies;
create policy "Anyone can read visible replies" on public.replies
  for select to anon, authenticated
  using (hidden = false and exists (select 1 from public.posts p where p.id = post_id and p.hidden = false));
drop policy if exists "Anyone can reply to a visible post" on public.replies;
create policy "Anyone can reply to a visible post" on public.replies
  for insert to anon, authenticated
  with check (hidden = false and exists (select 1 from public.posts p where p.id = post_id and p.hidden = false));

drop policy if exists "Anyone can read visible jobs" on public.jobs;
create policy "Anyone can read visible jobs" on public.jobs
  for select to anon, authenticated using (hidden = false);
drop policy if exists "Anyone can add a job" on public.jobs;
create policy "Anyone can add a job" on public.jobs
  for insert to anon, authenticated with check (hidden = false);

drop policy if exists "Anyone can read visible businesses" on public.businesses;
create policy "Anyone can read visible businesses" on public.businesses
  for select to anon, authenticated using (hidden = false);
drop policy if exists "Anyone can add a business" on public.businesses;
create policy "Anyone can add a business" on public.businesses
  for insert to anon, authenticated with check (hidden = false);

-- Contact messages: write-only for visitors. No select policy, so nobody but
-- the project owner (dashboard) can read them.
drop policy if exists "Anyone can send a contact message" on public.contact_messages;
create policy "Anyone can send a contact message" on public.contact_messages
  for insert to anon, authenticated with check (handled = false);

create index if not exists posts_created_at_idx on public.posts(created_at desc) where hidden = false;
create index if not exists jobs_created_at_idx on public.jobs(created_at desc) where hidden = false;
create index if not exists businesses_created_at_idx on public.businesses(created_at desc) where hidden = false;

commit;
