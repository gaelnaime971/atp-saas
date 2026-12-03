-- Check-in du jour : 5 questions posées à la première ouverture du
-- dashboard trader de la journée (components/dashboard/checkin/).
-- Le verdict est calculé côté navigateur par lib/checkin/verdict.ts
-- (fonction pure, sans IA) puis enregistré ici tel quel.
--
-- Même logique de « jour » que la routine pré-marché : checkin_date est la
-- date locale du navigateur du trader (lib/routine/day.ts).
--
-- Une ligne par trader et par jour (UNIQUE user_id + checkin_date) :
--   - status 'passe' : le trader a passé le check-in ; aucune réponse.
--   - status 'fait'  : les 5 réponses, le score et le verdict sont remplis.
--
-- N'alimente PAS l'ATP Score : un check-in n'est pas une routine faite
-- (l'axe Préparation ne lit que pre_market_routines). Lu par l'analyse
-- IA Mental (app/api/ai-coach-analysis) sur 30 jours.
--
-- Impact zéro sur les données existantes : table nouvelle, aucune table
-- existante modifiée, aucune suppression. Relançable.

-- ─── Table ─────────────────────────────────────────────────────────
create table if not exists public.daily_checkins (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles(id) on delete cascade,
  checkin_date  date not null,
  status        text not null check (status in ('fait', 'passe')),

  -- Les 5 réponses (NULL quand le check-in est passé).
  sleep         text check (sleep in ('mal', 'moyen', 'bien')),
  energy        text check (energy in ('fatigue', 'moyenne', 'en_forme')),
  mood          text check (mood in ('stresse', 'tendu', 'calme')),
  news          text check (news in ('mauvaise', 'rien', 'tres_bonne')),
  pressure      text check (pressure in ('oui', 'un_peu', 'non')),

  score         smallint check (score between 0 and 100),
  verdict       text check (verdict in ('feu_vert', 'prudence', 'pause')),

  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),

  unique (user_id, checkin_date),

  -- 'fait' : tout est rempli ; 'passe' : rien n'est rempli.
  constraint daily_checkins_status_coherent check (
    (status = 'fait'
      and sleep is not null and energy is not null and mood is not null
      and news is not null and pressure is not null
      and score is not null and verdict is not null)
    or
    (status = 'passe'
      and sleep is null and energy is null and mood is null
      and news is null and pressure is null
      and score is null and verdict is null)
  )
);

create index if not exists daily_checkins_user_date_idx
  on public.daily_checkins (user_id, checkin_date desc);

-- ─── Trigger updated_at (même modèle que pre_market_routines) ─────
create or replace function update_daily_checkins_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

drop trigger if exists daily_checkins_updated_at on public.daily_checkins;
create trigger daily_checkins_updated_at
  before update on public.daily_checkins
  for each row execute function update_daily_checkins_updated_at();

-- ─── RLS : même modèle que pre_market_routines ─────────────────────
-- Chaque trader ne voit et n'écrit que ses propres check-ins.
-- Pas de règle DELETE : historique conservé pour l'IA Mental.
alter table public.daily_checkins enable row level security;

drop policy if exists "users_select_own_checkins" on public.daily_checkins;
create policy "users_select_own_checkins"
  on public.daily_checkins
  for select
  using (auth.uid() = user_id);

drop policy if exists "users_insert_own_checkins" on public.daily_checkins;
create policy "users_insert_own_checkins"
  on public.daily_checkins
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "users_update_own_checkins" on public.daily_checkins;
create policy "users_update_own_checkins"
  on public.daily_checkins
  for update
  using (auth.uid() = user_id);

comment on table public.daily_checkins is
  'Check-in du jour (5 questions avant de trader). Une ligne par trader et par jour. Ne compte pas dans l''ATP Score ; lu par l''IA Mental.';
comment on column public.daily_checkins.checkin_date is
  'Date locale du navigateur du trader, même logique que pre_market_routines.routine_date.';
comment on column public.daily_checkins.score is
  'Forme du jour sur 100 (100 - 10 × points). NULL si le check-in est passé.';
