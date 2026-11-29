-- ═══════════════════════════════════════════════════════════════
-- « Mon compte » : expérience et instrument principal du membre.
--
-- Les deux listes de « Mon compte » s'affichaient comme enregistrées mais
-- n'étaient écrites nulle part. Codes stables (libellés dans
-- lib/account/profile-update.ts) :
--   experience      : debutant | intermediaire | avance | expert
--   main_instrument : ES | NQ | DAX | YM
-- NULL = non renseigné. Colonnes NON protégées : le membre les règle
-- lui-même (le déclencheur protect_profile_privileged_columns ne les
-- garde pas).
--
-- Run this in the Supabase SQL Editor. Idempotent.
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS experience text;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS main_instrument text;

COMMENT ON COLUMN public.profiles.experience IS
  'Expérience déclarée par le membre (debutant, intermediaire, avance, expert). NULL = non renseigné.';
COMMENT ON COLUMN public.profiles.main_instrument IS
  'Instrument principal déclaré par le membre (ES, NQ, DAX, YM). NULL = non renseigné.';

-- Recharge le schéma de l'API (sinon PGRST204 jusqu'au prochain rechargement).
NOTIFY pgrst, 'reload schema';

-- ─── Vérification : 2 lignes attendues ──────────────────────────
SELECT column_name AS colonne, data_type AS type, 'OK' AS etat
  FROM information_schema.columns
 WHERE table_schema = 'public'
   AND table_name = 'profiles'
   AND column_name IN ('experience', 'main_instrument')
 ORDER BY column_name;
