-- Page admin « Contenu RS », étape 2 : le studio et les comptes suivis en base.
--
-- Uniquement additif et relançable :
--   - 2 tables nouvelles (CREATE TABLE IF NOT EXISTS) ;
--   - 1 fonction de validation (CREATE OR REPLACE) ;
--   - aucune table ni colonne existante modifiée, aucun DROP, aucun DELETE,
--     aucun UPDATE, aucune ligne écrite par la migration.
--
-- Restent en démo jusqu'à la connexion Instagram (étape 3) : les réels de la
-- veille, mes derniers réels, les constats. Les colonnes qui les attendent
-- (vues habituelles, réel d'origine) sont là mais restent vides.
--
-- Accès : RLS, mêmes règles que les tables productivity_* :
-- public.is_admin() et user_id = auth.uid(). Lecture, ajout, modification et
-- suppression de ses propres lignes. Aucun accès membre.
-- La fonction updated_at commune public.productivity_touch_updated_at()
-- existe depuis 20261215000001_productivity.sql.

-- ─── 1. Comptes suivis ────────────────────────────────────────────
create table if not exists public.content_followed_accounts (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  -- @nom Instagram en minuscules : lettres, chiffres, points et _, 30 car. max,
  -- sans point au début, à la fin ni deux de suite.
  handle       text not null check (
    handle ~ '^@[a-z0-9._]{1,30}$'
    and handle !~ '^@\.' and handle !~ '\.$' and handle !~ '\.\.'
  ),
  niche        text not null check (niche in ('trading_fr', 'futures_us', 'mental', 'vente_formation')),
  -- Vues habituelles d'un réel du compte : NULL jusqu'au relevé Instagram.
  usual_views  integer check (usual_views >= 0),
  added_at     timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, handle)
);

-- ─── 2. Validation des versions du script ─────────────────────────
-- Un tableau de 0 à 6 versions (0 = pas encore de script). Chaque version est
-- un tableau de 3 à 8 phrases ; chaque phrase est un objet :
--   ai    texte de l'IA (300 car. max), ou NULL pour une phrase écrite par l'admin
--         (idée perso, phrase ajoutée) : pas de « Revenir au texte de l'IA ».
--   text  texte actuel (300 car. max, peut être vide pendant l'écriture).
-- « Revenir au texte de l'IA » sur une phrase = text reprend la valeur de ai.
create or replace function public.content_script_versions_ok(versions jsonb)
returns boolean
language plpgsql
immutable
as $$
declare
  v jsonb;
  l jsonb;
begin
  if versions is null or jsonb_typeof(versions) <> 'array' or jsonb_array_length(versions) > 6 then
    return false;
  end if;
  for v in select * from jsonb_array_elements(versions) loop
    if jsonb_typeof(v) <> 'array' or jsonb_array_length(v) not between 3 and 8 then
      return false;
    end if;
    for l in select * from jsonb_array_elements(v) loop
      if jsonb_typeof(l) <> 'object' then return false; end if;
      if jsonb_typeof(l->'text') is distinct from 'string' or char_length(l->>'text') > 300 then
        return false;
      end if;
      if jsonb_typeof(l->'ai') not in ('string', 'null') or char_length(l->>'ai') > 300 then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end $$;

comment on function public.content_script_versions_ok(jsonb) is
  'Contenu RS : garde côté serveur des versions d''un script (6 max, 3 à 8 phrases {ai, text}, 300 car. par phrase).';

-- ─── 3. Idées du studio ───────────────────────────────────────────
create table if not exists public.content_ideas (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  hook             text not null check (char_length(btrim(hook)) between 1 and 200),
  funnel           text not null check (funnel in ('TOFU', 'MOFU', 'BOFU')),
  -- Mot-clé de l'appel, en majuscules, sans espace. NULL = pas de mot-clé prévu.
  keyword          text check (char_length(keyword) between 1 and 24 and keyword = upper(keyword) and keyword !~ '\s'),
  -- Plan de tournage et ce que déclenche l'appel (facultatifs).
  plan             text check (char_length(plan) <= 200),
  goal             text check (char_length(goal) <= 200),
  -- Colonne du tableau : idea (Idées), script (Script prêt), shot (Tourné), posted (Posté).
  board_column     text not null default 'idea' check (board_column in ('idea', 'script', 'shot', 'posted')),
  shot_at          timestamptz,
  -- Date de publication : l'objectif de la semaine compte les idées postées
  -- cette semaine (lundi–dimanche, fuseau de l'admin) d'après cette date.
  posted_at        timestamptz,
  -- Lien du réel Instagram publié (facultatif) : servira à rattacher les vues à l'étape 3.
  instagram_url    text check (char_length(instagram_url) <= 300 and instagram_url ~ '^https://(www\.)?instagram\.com/[^[:space:]]+$'),
  -- Réel d'origine quand l'idée vient de la veille (facultatif). Pas de clé
  -- étrangère tant que la table des réels de la veille n'existe pas (étape 3) ;
  -- le compte, le hook et l'alpha sont recopiés pour rester lisibles.
  source_reel_id   uuid,
  source_handle    text check (char_length(source_handle) <= 31),
  source_hook      text check (char_length(source_hook) <= 300),
  source_alpha     numeric(6, 2) check (source_alpha >= 0),
  -- Versions du script et version choisie (voir content_script_versions_ok).
  script_versions  jsonb not null default '[]'::jsonb check (public.content_script_versions_ok(script_versions)),
  version_index    smallint not null default 0,
  -- Idées de « Démarrer avec 3 idées prêtes » : une clé par idée de départ,
  -- unique par admin, pour qu'un second clic ne crée jamais de doublon.
  starter_key      text check (starter_key ~ '^[a-z0-9-]{1,32}$'),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  check (version_index >= 0 and (version_index = 0 or version_index < jsonb_array_length(script_versions))),
  unique (user_id, starter_key)
);

create index if not exists content_followed_accounts_user_idx on public.content_followed_accounts (user_id, added_at);
create index if not exists content_ideas_user_created_idx on public.content_ideas (user_id, created_at);
create index if not exists content_ideas_user_posted_idx on public.content_ideas (user_id, posted_at desc)
  where posted_at is not null;

create or replace trigger content_followed_accounts_updated_at
  before update on public.content_followed_accounts
  for each row execute function public.productivity_touch_updated_at();
create or replace trigger content_ideas_updated_at
  before update on public.content_ideas
  for each row execute function public.productivity_touch_updated_at();

-- ─── RLS : admin seulement, ses propres lignes ────────────────────
alter table public.content_followed_accounts enable row level security;
alter table public.content_ideas enable row level security;

do $$
declare
  t text;
begin
  foreach t in array array['content_followed_accounts', 'content_ideas']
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
    if not exists (select 1 from pg_policies where schemaname = 'public' and tablename = t and policyname = t || '_admin_delete') then
      execute format('create policy %I on public.%I for delete using (public.is_admin() and user_id = auth.uid())', t || '_admin_delete', t);
    end if;
  end loop;
end $$;

comment on table public.content_followed_accounts is
  'Contenu RS : comptes Instagram suivis par la veille (@nom unique par admin, niche). usual_views reste NULL jusqu''au relevé Instagram.';
comment on table public.content_ideas is
  'Contenu RS : idées du studio (hook, étape, mot-clé, colonne du tableau, dates de tournage et de publication, versions du script avec texte de l''IA et texte actuel par phrase).';
