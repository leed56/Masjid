-- ============================================================
-- Board / committee members — position + name (no leave; staff-only feature)
-- ============================================================

CREATE TABLE IF NOT EXISTS board_members (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  masjid_id  uuid NOT NULL REFERENCES masjids(id) ON DELETE CASCADE,
  name       text NOT NULL,
  position   text NOT NULL DEFAULT 'committee_member',
  phone      text,
  email      text,
  sort_order integer NOT NULL DEFAULT 0,
  status     text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now()
);
-- position ∈ president | vice_president | secretary | joint_secretary |
--            treasurer | asst_treasurer | trustee | advisor | committee_member | other
CREATE INDEX IF NOT EXISTS board_members_masjid_idx ON board_members(masjid_id);

ALTER TABLE board_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "admin can manage board" ON board_members;
CREATE POLICY "admin can manage board" ON board_members
  FOR ALL USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary','treasurer']))
  WITH CHECK (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary','treasurer']));

DROP POLICY IF EXISTS "staff can view board" ON board_members;
CREATE POLICY "staff can view board" ON board_members
  FOR SELECT USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary','treasurer','collector','moulavi','muazzin','madarsa_admin']));

-- members (mobile app) can see their masjid's committee
DROP POLICY IF EXISTS "member can view board" ON board_members;
CREATE POLICY "member can view board" ON board_members
  FOR SELECT USING (masjid_id IN (SELECT get_my_member_masjid_ids()));
