-- Page admin « Productivité » : rituel avant session modifiable.
--
-- Uniquement additif et relançable :
--   - 2 tables nouvelles (CREATE TABLE IF NOT EXISTS) ;
--   - 1 fonction de validation (CREATE OR REPLACE) ;
--   - aucune colonne existante modifiée, aucun DROP, aucun DELETE, aucun UPDATE,
--     aucune ligne écrite par la migration.
--
-- Ce qui ne bouge pas :
--   - productivity_rituals (sport, med, routine, journal) reste telle quelle et
--     continue d'être lue : c'est l'historique des étapes faites ou passées.
--   - productivity_settings.sport_min / med_min / routine_min restent : tant que
--     le rituel n'a pas été modifié, le rituel par défaut reprend ces durées.
--   - Un jour sans version de rituel (tous les jours d'avant) garde l'ancienne
--     règle de score : historique inchangé.
--
-- Accès : RLS, mêmes règles que les autres tables productivity_* :
-- public.is_admin() et user_id = auth.uid(). Pas de règle DELETE.

-- ─── 1. Validation d'une liste d'étapes (aussi la garde côté serveur) ─
-- NULL = rituel par défaut. Sinon un tableau de 0 à 5 étapes :
--   id      texte [a-z0-9_-], 1 à 32 car., unique, ni « session » ni « journal »
--   name    texte non vide, 28 car. max
--   note    texte facultatif, 60 car. max
--   ico     une des 12 icônes
--   d       durée en minutes, entier de 5 à 120
--   fixed   booléen ; true = à heure fixe, avec at (minutes depuis minuit, 0-1439)
--   act     'check' | 'focus' | 'page'
--   wh      booléen facultatif (WHOOP coche l'étape), seulement pour 'check'
--   breath  'carre' | 'coherence', facultatif, seulement pour 'focus'
--   url     obligatoire pour 'page' : adresse interne « /… » (pas « // ») ou « https://… »,
--           200 car. max, sans espace ni caractère de contrôle
create or replace function public.productivity_ritual_steps_ok(steps jsonb)
returns boolean
language plpgsql
immutable
as $$
declare
  s jsonb;
  ids text[] := '{}';
  sid text;
  u text;
begin
  if steps is null then
    return true;
  end if;
  if jsonb_typeof(steps) <> 'array' or jsonb_array_length(steps) > 5 then
    return false;
  end if;
  for s in select * from jsonb_array_elements(steps) loop
    if jsonb_typeof(s) <> 'object' then return false; end if;

    sid := s->>'id';
    if sid is null or sid !~ '^[a-z0-9][a-z0-9_-]{0,31}$' or sid in ('session', 'journal') or sid = any(ids) then
      return false;
    end if;
    ids := ids || sid;

    if jsonb_typeof(s->'name') is distinct from 'string' or btrim(s->>'name') = '' or char_length(s->>'name') > 28 then return false; end if;
    if s ? 'note' and (jsonb_typeof(s->'note') <> 'string' or char_length(s->>'note') > 60) then return false; end if;
    if s->>'ico' is null or s->>'ico' not in ('padel', 'dumbbell', 'drop', 'sun', 'med', 'heart', 'book', 'news', 'chart', 'routine', 'flag', 'coffee') then
      return false;
    end if;
    if jsonb_typeof(s->'d') is distinct from 'number' or (s->>'d') !~ '^\d+$' or (s->>'d')::int not between 5 and 120 then
      return false;
    end if;
    if jsonb_typeof(s->'fixed') is distinct from 'boolean' then return false; end if;
    if (s->>'fixed')::boolean then
      if jsonb_typeof(s->'at') is distinct from 'number' or (s->>'at') !~ '^\d+$' or (s->>'at')::int not between 0 and 1439 then
        return false;
      end if;
    end if;

    if s->>'act' is null or s->>'act' not in ('check', 'focus', 'page') then return false; end if;
    if s ? 'wh' and (jsonb_typeof(s->'wh') <> 'boolean' or ((s->>'wh')::boolean and s->>'act' <> 'check')) then
      return false;
    end if;
    if s ? 'breath' and (s->>'breath' is null or s->>'breath' not in ('carre', 'coherence')) then return false; end if;

    if s->>'act' = 'page' then
      u := s->>'url';
      if u is null or char_length(u) > 200 or u ~ '[[:space:][:cntrl:]]' then return false; end if;
      if not ((u ~ '^/' and u !~ '^/[/\\]') or u ~ '^https://[^/\\]') then return false; end if;
    elsif s ? 'url' and (jsonb_typeof(s->'url') <> 'string' or char_length(s->>'url') > 200) then
      return false;
    end if;
  end loop;
  return true;
end $$;

comment on function public.productivity_ritual_steps_ok(jsonb) is
  'Productivité : garde côté serveur d''une liste d''étapes du rituel (5 max, longueurs, icônes, durées, actions, adresses / ou https:// seulement).';

-- ─── 2. Définition du rituel, par version ─────────────────────────
-- Une version par jour de départ : le rituel d'un jour J est la dernière
-- version dont valid_from <= J. Modifier le rituel aujourd'hui réécrit la
-- version du jour (upsert) : les jours passés gardent la leur.
create table if not exists public.productivity_ritual_versions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  valid_from  date not null,
  -- NULL = rituel par défaut (durées de productivity_settings).
  steps       jsonb check (public.productivity_ritual_steps_ok(steps)),
  -- Marge avant l'ouverture US des étapes « avant la session ».
  buffer_min  smallint not null default 10 check (buffer_min in (0, 5, 10, 15, 20, 30)),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, valid_from)
);

-- ─── 3. État du jour de chaque étape ──────────────────────────────
-- Une ligne par étape et par jour (upsert), pour toutes les étapes, même
-- nouvelles. Les lignes d'avant restent dans productivity_rituals et sont
-- toujours lues : pour un même jour et une même étape, la ligne d'ici gagne.
create table if not exists public.productivity_ritual_marks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day         date not null,
  -- id de l'étape dans la définition (sport, med, routine, e…) ou « journal ».
  step_id     text not null check (step_id ~ '^[a-z0-9][a-z0-9_-]{0,31}$'),
  done        boolean not null default false,
  done_at     timestamptz,
  skipped     boolean not null default false,
  source      text check (source in ('manuel', 'whoop')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, day, step_id)
);

create index if not exists productivity_ritual_versions_user_from_idx on public.productivity_ritual_versions (user_id, valid_from desc);
create index if not exists productivity_ritual_marks_user_day_idx on public.productivity_ritual_marks (user_id, day desc);

create or replace trigger productivity_ritual_versions_updated_at
  before update on public.productivity_ritual_versions
  for each row execute function public.productivity_touch_updated_at();
create or replace trigger productivity_ritual_marks_updated_at
  before update on public.productivity_ritual_marks
  for each row execute function public.productivity_touch_updated_at();

-- ─── RLS : admin seulement, ses propres lignes ────────────────────
alter table public.productivity_ritual_versions enable row level security;
alter table public.productivity_ritual_marks enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['productivity_ritual_versions', 'productivity_ritual_marks']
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

comment on table public.productivity_ritual_versions is
  'Productivité : définition du rituel avant session (étapes, marge avant l''ouverture), une version par jour de départ. steps NULL = rituel par défaut.';
comment on table public.productivity_ritual_marks is
  'Productivité : état du jour de chaque étape du rituel (faite, à quelle heure, passée). Complète productivity_rituals, gardée pour l''historique.';
