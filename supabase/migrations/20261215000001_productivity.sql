-- Page admin « Productivité » : ce que la page garde d'un jour à l'autre.
--
-- Le « jour » (colonnes day / planned_date) est la date dans le fuseau de
-- référence de l'admin (productivity_settings.home_tz, America/Guadeloupe
-- par défaut), calculée par le navigateur. Jamais une date UTC du serveur.
--
-- Uniquement additif et relançable :
--   - admin_tasks : colonnes ajoutées (ADD COLUMN IF NOT EXISTS). Les lignes
--     existantes ne sont pas modifiées ; elles lisent les valeurs par défaut
--     (priorité 0, pas Top 3) et n'ont pas de jour prévu, donc l'écran Tâches
--     (kanban) continue de marcher sans changement.
--   - 5 tables nouvelles (CREATE TABLE IF NOT EXISTS).
--   - Aucun DROP, aucun DELETE, aucun UPDATE.
--
-- Accès : RLS sur chaque table. Les tables productivity_* sont réservées à un
-- admin (public.is_admin(), la règle admin du projet depuis 20260324000002)
-- et à ses propres lignes (user_id = auth.uid()). Aucun accès membre.
-- Une ligne par jour et par élément (contraintes UNIQUE) : écriture en upsert.

-- ─── 1. Tâches : admin_tasks étendue ──────────────────────────────
alter table public.admin_tasks add column if not exists planned_date date;
alter table public.admin_tasks add column if not exists planned_min smallint
  check (planned_min between 0 and 1439);
alter table public.admin_tasks add column if not exists duration_min smallint
  check (duration_min between 5 and 720);
alter table public.admin_tasks add column if not exists category text
  check (category in ('trading', 'corps', 'business', 'contenu', 'perso'));
alter table public.admin_tasks add column if not exists priority smallint not null default 0
  check (priority between 0 and 2);
alter table public.admin_tasks add column if not exists top3 boolean not null default false;
alter table public.admin_tasks add column if not exists done_at timestamptz;
alter table public.admin_tasks add column if not exists abandoned_at timestamptz;

create index if not exists admin_tasks_planned_date_idx
  on public.admin_tasks (planned_date)
  where planned_date is not null;

comment on column public.admin_tasks.planned_date is
  'Productivité : jour prévu (date dans le fuseau de référence). NULL = tâche du kanban seulement.';
comment on column public.admin_tasks.planned_min is
  'Productivité : heure prévue, en minutes depuis minuit (0-1439). NULL = sans horaire.';
comment on column public.admin_tasks.priority is
  'Productivité : 0 normale, 1 = « ! », 2 = « !! ».';
comment on column public.admin_tasks.top3 is
  'Productivité : tâche du Top 3 du jour (compte double dans le score).';
comment on column public.admin_tasks.abandoned_at is
  'Productivité : abandonnée à la clôture (choix explicite). La ligne est gardée.';

-- ─── Fonction updated_at commune aux tables productivity_* ─────────
create or replace function public.productivity_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ─── 2. Rituel du jour ────────────────────────────────────────────
create table if not exists public.productivity_rituals (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day         date not null,
  step        text not null check (step in ('sport', 'med', 'routine', 'journal')),
  done        boolean not null default false,
  done_at     timestamptz,
  skipped     boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, day, step)
);

-- ─── 3. Diffusion du jour ─────────────────────────────────────────
create table if not exists public.productivity_posts (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day         date not null,
  channel     text not null check (channel in ('ig', 'x', 'dc')),
  state       text not null default 'todo' check (state in ('todo', 'later', 'ready', 'prog', 'pub')),
  -- Heure de publication (pub) ou heure programmée (prog), en minutes depuis minuit.
  at_min      smallint check (at_min between 0 and 1439),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, day, channel)
);

-- ─── 4. Messages du jour (créneaux de réponse) ────────────────────
create table if not exists public.productivity_inbox_slots (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day             date not null,
  slot            smallint not null check (slot between 0 and 5),
  done            boolean not null default false,
  done_at         timestamptz,
  -- Canaux mis à zéro pendant le créneau (wa, sms, ig, x, dc).
  channels_zeroed text[] not null default '{}',
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  unique (user_id, day, slot)
);

-- ─── 5. Clôture du jour ───────────────────────────────────────────
create table if not exists public.productivity_days (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day               date not null,
  -- NULL = pas clôturé (ou rouvert le jour même) ; le score figé est alors ignoré.
  closed_at         timestamptz,
  score             smallint check (score between 0 and 100),
  pillar_rituals    numeric(4, 3) check (pillar_rituals between 0 and 1),
  pillar_tasks      numeric(4, 3) check (pillar_tasks between 0 and 1),
  pillar_diffusion  numeric(4, 3) check (pillar_diffusion between 0 and 1),
  pillar_messages   numeric(4, 3) check (pillar_messages between 0 and 1),
  -- Formulaire de clôture.
  energy            smallint check (energy between 1 and 5),
  victory           text check (char_length(victory) <= 500),
  moved_count       smallint check (moved_count >= 0),
  abandoned_count   smallint check (abandoned_count >= 0),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (user_id, day)
);

-- ─── 6. Réglages ──────────────────────────────────────────────────
create table if not exists public.productivity_settings (
  user_id           uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  home_tz           text not null default 'America/Guadeloupe',
  stress_threshold  smallint not null default 25 check (stress_threshold between 5 and 60),
  sport_min         smallint not null default 50 check (sport_min between 10 and 240),
  med_min           smallint not null default 10 check (med_min between 1 and 60),
  routine_min       smallint not null default 25 check (routine_min between 5 and 120),
  breath            text not null default 'carre' check (breath in ('carre', 'coherence')),
  month_goal        numeric(12, 2) check (month_goal >= 0),
  month_goal_unit   text not null default '€' check (char_length(month_goal_unit) <= 4),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- ─── Index de lecture par jour ────────────────────────────────────
create index if not exists productivity_rituals_user_day_idx on public.productivity_rituals (user_id, day desc);
create index if not exists productivity_posts_user_day_idx on public.productivity_posts (user_id, day desc);
create index if not exists productivity_inbox_slots_user_day_idx on public.productivity_inbox_slots (user_id, day desc);
create index if not exists productivity_days_user_day_idx on public.productivity_days (user_id, day desc);

-- ─── Triggers updated_at (CREATE OR REPLACE : relançable sans DROP) ─
create or replace trigger productivity_rituals_updated_at
  before update on public.productivity_rituals
  for each row execute function public.productivity_touch_updated_at();
create or replace trigger productivity_posts_updated_at
  before update on public.productivity_posts
  for each row execute function public.productivity_touch_updated_at();
create or replace trigger productivity_inbox_slots_updated_at
  before update on public.productivity_inbox_slots
  for each row execute function public.productivity_touch_updated_at();
create or replace trigger productivity_days_updated_at
  before update on public.productivity_days
  for each row execute function public.productivity_touch_updated_at();
create or replace trigger productivity_settings_updated_at
  before update on public.productivity_settings
  for each row execute function public.productivity_touch_updated_at();

-- ─── RLS : admin seulement, ses propres lignes ────────────────────
-- Pas de règle DELETE : rien n'est supprimé depuis la page.
alter table public.productivity_rituals enable row level security;
alter table public.productivity_posts enable row level security;
alter table public.productivity_inbox_slots enable row level security;
alter table public.productivity_days enable row level security;
alter table public.productivity_settings enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['productivity_rituals', 'productivity_posts', 'productivity_inbox_slots', 'productivity_days', 'productivity_settings']
  loop
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_admin_select') then
      execute format('create policy %I on public.%I for select using (public.is_admin() and user_id = auth.uid())', t || '_admin_select', t);
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_admin_insert') then
      execute format('create policy %I on public.%I for insert with check (public.is_admin() and user_id = auth.uid())', t || '_admin_insert', t);
    end if;
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_admin_update') then
      execute format('create policy %I on public.%I for update using (public.is_admin() and user_id = auth.uid()) with check (public.is_admin() and user_id = auth.uid())', t || '_admin_update', t);
    end if;
  end loop;
end $$;

comment on table public.productivity_rituals is 'Productivité : rituel du jour (sport, méditation, routine, journal), une ligne par étape et par jour.';
comment on table public.productivity_posts is 'Productivité : diffusion du jour (Instagram, X, Discord), une ligne par canal et par jour.';
comment on table public.productivity_inbox_slots is 'Productivité : créneaux de réponse aux messages, une ligne par créneau et par jour.';
comment on table public.productivity_days is 'Productivité : clôture du jour (score figé, 4 piliers, formulaire). Rouvrir = closed_at à NULL.';
comment on table public.productivity_settings is 'Productivité : réglages de l''admin (fuseau de référence, seuil de stress, durées du rituel, objectif du mois).';
