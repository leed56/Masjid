-- ============================================================
-- Ramadan extras: kanji/poringe + hisbul quran + in-kind sponsors,
-- 27th-night special program, and Eid prayer/khutba scheduling
-- ============================================================

-- 1. Generalize the ifthar-sponsor table to cover all Ramadan drives + in-kind
ALTER TABLE ramadan_ifthar_sponsors
  ADD COLUMN IF NOT EXISTS category          text NOT NULL DEFAULT 'ifthar',
  ADD COLUMN IF NOT EXISTS contribution_type text NOT NULL DEFAULT 'money',
  ADD COLUMN IF NOT EXISTS item_description   text,
  ADD COLUMN IF NOT EXISTS quantity           text;
-- category ∈ ifthar | kanji | hisbul_quran | laylatul_qadr | other
-- contribution_type ∈ money | in_kind  (in_kind uses item_description + quantity)

-- 2. Special programs: 27th night + the two Eids (prayer time + khateeb)
CREATE TABLE IF NOT EXISTS ramadan_special_programs (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  masjid_id      uuid NOT NULL REFERENCES masjids(id) ON DELETE CASCADE,
  program_id     uuid REFERENCES ramadan_programs(id) ON DELETE SET NULL,
  gregorian_year integer,
  type           text NOT NULL DEFAULT 'laylatul_qadr',
  title          text,
  event_date     date,
  start_time     time,
  khateeb_name   text,
  imam_name      text,
  location       text,
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
-- type ∈ laylatul_qadr | eid_fitr | eid_adha | other
CREATE INDEX IF NOT EXISTS ramadan_special_masjid_idx ON ramadan_special_programs(masjid_id);

ALTER TABLE ramadan_special_programs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin can manage special programs" ON ramadan_special_programs;
CREATE POLICY "admin can manage special programs" ON ramadan_special_programs
  FOR ALL USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary','treasurer']))
  WITH CHECK (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary','treasurer']));

DROP POLICY IF EXISTS "staff can view special programs" ON ramadan_special_programs;
CREATE POLICY "staff can view special programs" ON ramadan_special_programs
  FOR SELECT USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary','treasurer','collector','moulavi','muazzin']));

-- members (mobile app) can read their masjid's special programs
DROP POLICY IF EXISTS "member can view special programs" ON ramadan_special_programs;
CREATE POLICY "member can view special programs" ON ramadan_special_programs
  FOR SELECT USING (masjid_id IN (SELECT get_my_member_masjid_ids()));
