-- ═══════════════════════════════════════════════════════════════
-- Agenda Terminal : corriger ou ajouter la date d'une publication à date
-- calculée (lib/market/calendar/scheduled.ts : ISM, ADP, PMI S&P Global,
-- PMI de Chicago, Conference Board, Université du Michigan, stocks EIA).
--
-- 1. market_agenda_items.kind accepte « release » (en plus de earnings
--    et speech).
-- 2. Colonne release_code : code de la publication corrigée (ex.
--    ism_mfg). Obligatoire pour « release », vide sinon.
--
-- Accès inchangé : lecture par les membres via has_dashboard_access(),
-- écriture par le service-role seulement (route admin vérifiée).
--
-- Run this in the Supabase SQL Editor. Relançable. Aucun DELETE.
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE public.market_agenda_items ADD COLUMN IF NOT EXISTS release_code text;

DO $$
DECLARE
  c record;
BEGIN
  -- Ancienne contrainte de la colonne kind (nom généré par Postgres).
  FOR c IN
    SELECT conname FROM pg_constraint
     WHERE conrelid = 'public.market_agenda_items'::regclass
       AND contype = 'c'
       AND pg_get_constraintdef(oid) LIKE '%kind%'
       AND conname <> 'market_agenda_items_kind_release_check'
  LOOP
    EXECUTE format('ALTER TABLE public.market_agenda_items DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.market_agenda_items DROP CONSTRAINT IF EXISTS market_agenda_items_kind_release_check;
ALTER TABLE public.market_agenda_items ADD CONSTRAINT market_agenda_items_kind_release_check CHECK (
  kind IN ('earnings', 'speech', 'release')
  AND (kind = 'release') = (release_code IS NOT NULL)
  AND (release_code IS NULL OR release_code ~ '^[a-z_]{2,32}$')
);

COMMENT ON COLUMN public.market_agenda_items.release_code IS
  'Publication à date calculée corrigée ou ajoutée par l''admin (kind = release), ex. ism_mfg.';

-- Recharge le schéma de l'API.
NOTIFY pgrst, 'reload schema';

-- ─── Vérification ───────────────────────────────────────────────
SELECT 'colonne release_code' AS verification,
       CASE WHEN EXISTS (SELECT 1 FROM information_schema.columns
                          WHERE table_schema = 'public' AND table_name = 'market_agenda_items'
                            AND column_name = 'release_code') THEN 'OK' ELSE 'KO' END AS etat
UNION ALL
SELECT 'contrainte kind (earnings, speech, release)',
       CASE WHEN EXISTS (SELECT 1 FROM pg_constraint
                          WHERE conrelid = 'public.market_agenda_items'::regclass
                            AND conname = 'market_agenda_items_kind_release_check') THEN 'OK' ELSE 'KO' END
UNION ALL
SELECT 'lignes existantes conformes',
       CASE WHEN NOT EXISTS (SELECT 1 FROM public.market_agenda_items
                              WHERE kind NOT IN ('earnings', 'speech', 'release')
                                 OR (kind = 'release') <> (release_code IS NOT NULL)) THEN 'OK' ELSE 'KO' END;
