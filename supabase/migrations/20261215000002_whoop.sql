-- Page admin « Productivité » : connexion WHOOP (API officielle, OAuth).
--
-- Uniquement additif et relançable :
--   - whoop_tokens : table nouvelle (CREATE TABLE IF NOT EXISTS) ;
--   - productivity_rituals.source : colonne ajoutée (ADD COLUMN IF NOT EXISTS),
--     sans valeur par défaut : les lignes existantes restent telles quelles
--     (NULL se lit « manuel »).
--   - Aucun DROP, aucun DELETE, aucun UPDATE.
--
-- Accès à whoop_tokens : RLS activé SANS AUCUNE RÈGLE, et privilèges retirés
-- aux rôles du navigateur (anon, authenticated). La table n'est lue et écrite
-- que côté serveur, avec la clé service, après la vérification admin.

-- ─── 1. Jetons WHOOP ──────────────────────────────────────────────
create table if not exists public.whoop_tokens (
  user_id        uuid primary key references public.profiles(id) on delete cascade,
  -- Identifiant WHOOP du compte connecté (pas de nom, pas d'e-mail).
  whoop_user_id  text,
  access_token   text not null,
  -- WHOOP renvoie un nouveau jeton de renouvellement à chaque renouvellement :
  -- seul le dernier est valable.
  refresh_token  text,
  expires_at     timestamptz not null,
  scope          text,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create or replace function public.whoop_tokens_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create or replace trigger whoop_tokens_updated_at
  before update on public.whoop_tokens
  for each row execute function public.whoop_tokens_touch_updated_at();

alter table public.whoop_tokens enable row level security;
-- Aucune policy : ni lecture ni écriture depuis le navigateur.
revoke all on table public.whoop_tokens from anon, authenticated;

comment on table public.whoop_tokens is
  'WHOOP (page Productivité) : jetons OAuth de l''admin. Serveur seulement (clé service), RLS sans règle.';

-- ─── 2. Rituel : d'où vient la coche ──────────────────────────────
alter table public.productivity_rituals add column if not exists source text
  check (source in ('manuel', 'whoop'));

comment on column public.productivity_rituals.source is
  'Productivité : « manuel » (coché ou décoché à la main, NULL se lit pareil) ou « whoop » (activité WHOOP d''au moins 20 min avant l''ouverture US). Le choix manuel gagne toujours.';
