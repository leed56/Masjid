-- ============================================================
-- Branch masjids: a branch is a masjids row pointing to its parent.
-- All per-masjid data scoping (members/staff/funds/collections/expenses/…)
-- already keys on masjid_id, so no other schema changes are needed.
-- ============================================================

ALTER TABLE masjids
  ADD COLUMN IF NOT EXISTS parent_masjid_id uuid REFERENCES masjids(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS masjids_parent_idx ON masjids(parent_masjid_id);
