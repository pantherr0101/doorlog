-- Door Log database. Paste into Supabase: SQL Editor > New query > Run. Safe to run again.
--
-- One row per logged door. Rows are never hard-deleted by the app: an undo or delete sets
-- deleted = true so the change reaches every device. Each person sees only their own rows.
-- To add reps later: add a teams table and a policy letting a team admin read members' rows;
-- nothing here needs to change.

create table if not exists public.doors (
  id          text primary key,               -- made on the phone, so offline logs never collide
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  ts          timestamptz not null,           -- when the door was logged
  num         text,
  street      text,
  outcome     text,                           -- none, nosol, slam, renter, done, noask, ask, talk (old), call, lead
  tags        text[] not null default '{}',   -- Windows, Shower, Competitor
  note        text,
  lat         double precision,
  lng         double precision,
  acc         integer,                        -- GPS accuracy in metres, when the location came from GPS
  src         text,                           -- tap, gps, house (older app versions)
  deleted     boolean not null default false,
  updated_at  timestamptz not null default now()
);

create index if not exists doors_user_updated on public.doors (user_id, updated_at);

create table if not exists public.settings (
  user_id     uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  goals       jsonb not null default '{}'::jsonb,
  area        text,
  updated_at  timestamptz not null default now()
);

-- updated_at is set by the database, so "what changed since my last sync" is reliable.
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

drop trigger if exists doors_touch on public.doors;
create trigger doors_touch before insert or update on public.doors
  for each row execute function public.touch_updated_at();
drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before insert or update on public.settings
  for each row execute function public.touch_updated_at();

alter table public.doors enable row level security;
alter table public.settings enable row level security;

drop policy if exists "own doors: read" on public.doors;
drop policy if exists "own doors: add" on public.doors;
drop policy if exists "own doors: change" on public.doors;
create policy "own doors: read"   on public.doors for select to authenticated using (user_id = auth.uid());
create policy "own doors: add"    on public.doors for insert to authenticated with check (user_id = auth.uid());
create policy "own doors: change" on public.doors for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own settings: read" on public.settings;
drop policy if exists "own settings: add" on public.settings;
drop policy if exists "own settings: change" on public.settings;
create policy "own settings: read"   on public.settings for select to authenticated using (user_id = auth.uid());
create policy "own settings: add"    on public.settings for insert to authenticated with check (user_id = auth.uid());
create policy "own settings: change" on public.settings for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Street scores per area, written nightly by DoorDex on the Mac. Private: signed-in users can read;
-- only the Mac (with the service key) writes.
insert into storage.buckets (id, name, public) values ('scores', 'scores', false)
  on conflict (id) do nothing;
drop policy if exists "signed-in read scores" on storage.objects;
create policy "signed-in read scores" on storage.objects for select to authenticated
  using (bucket_id = 'scores');
