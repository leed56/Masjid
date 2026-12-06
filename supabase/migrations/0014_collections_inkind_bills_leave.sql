-- ============================================================
-- Phase 2 migrations: collections, in_kind_donations, bills, staff_leave_requests
-- ============================================================

-- 2a. Collections (non-member cash collection drives) ---------
CREATE TABLE IF NOT EXISTS collections (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  masjid_id      uuid NOT NULL REFERENCES masjids(id) ON DELETE CASCADE,
  fund_id        uuid REFERENCES funds(id) ON DELETE SET NULL,
  type           text NOT NULL DEFAULT 'general',
  title          text,
  amount         numeric NOT NULL DEFAULT 0,
  collected_date date NOT NULL DEFAULT CURRENT_DATE,
  collected_by   uuid,
  donor_name     text,
  donor_phone    text,
  reference_no   text,
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS collections_masjid_idx ON collections(masjid_id);
CREATE INDEX IF NOT EXISTS collections_type_idx   ON collections(type);
ALTER TABLE collections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin/treasurer can manage collections" ON collections;
CREATE POLICY "admin/treasurer can manage collections" ON collections
  FOR ALL USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer']))
  WITH CHECK (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer']));
DROP POLICY IF EXISTS "staff can view collections" ON collections;
CREATE POLICY "staff can view collections" ON collections
  FOR SELECT USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer','secretary','collector']));

-- 2b. In-kind donations (asset register) ----------------------
CREATE TABLE IF NOT EXISTS in_kind_donations (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  masjid_id       uuid NOT NULL REFERENCES masjids(id) ON DELETE CASCADE,
  item_name       text NOT NULL,
  category        text NOT NULL DEFAULT 'other',
  donor_name      text,
  donor_phone     text,
  estimated_value numeric DEFAULT 0,
  quantity        integer NOT NULL DEFAULT 1,
  condition       text DEFAULT 'good',
  status          text NOT NULL DEFAULT 'in_use',
  received_date   date NOT NULL DEFAULT CURRENT_DATE,
  photo_url       text,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS in_kind_masjid_idx ON in_kind_donations(masjid_id);
ALTER TABLE in_kind_donations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin/treasurer can manage in_kind" ON in_kind_donations;
CREATE POLICY "admin/treasurer can manage in_kind" ON in_kind_donations
  FOR ALL USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer']))
  WITH CHECK (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer']));
DROP POLICY IF EXISTS "staff can view in_kind" ON in_kind_donations;
CREATE POLICY "staff can view in_kind" ON in_kind_donations
  FOR SELECT USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer','secretary']));

-- 2c. Bills (recurring utilities) -----------------------------
CREATE TABLE IF NOT EXISTS bills (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  masjid_id      uuid NOT NULL REFERENCES masjids(id) ON DELETE CASCADE,
  fund_id        uuid REFERENCES funds(id) ON DELETE SET NULL,
  utility_type   text NOT NULL DEFAULT 'electricity',
  provider       text,
  account_no     text,
  billing_period text,
  amount         numeric NOT NULL DEFAULT 0,
  due_date       date,
  paid           boolean NOT NULL DEFAULT false,
  paid_date      date,
  expense_id     uuid REFERENCES expenses(id) ON DELETE SET NULL,
  bill_url       text,
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bills_masjid_idx ON bills(masjid_id);
CREATE INDEX IF NOT EXISTS bills_paid_idx   ON bills(paid);
ALTER TABLE bills ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin/treasurer can manage bills" ON bills;
CREATE POLICY "admin/treasurer can manage bills" ON bills
  FOR ALL USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer']))
  WITH CHECK (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer']));
DROP POLICY IF EXISTS "staff can view bills" ON bills;
CREATE POLICY "staff can view bills" ON bills
  FOR SELECT USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer','secretary']));

-- 2d. Staff leave requests ------------------------------------
CREATE TABLE IF NOT EXISTS staff_leave_requests (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  masjid_id    uuid NOT NULL REFERENCES masjids(id) ON DELETE CASCADE,
  staff_id     uuid NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  leave_type   text NOT NULL DEFAULT 'annual',
  start_date   date NOT NULL,
  end_date     date NOT NULL,
  days         integer NOT NULL DEFAULT 1,
  reason       text,
  status       text NOT NULL DEFAULT 'pending',
  reviewed_by  uuid,
  review_notes text,
  reviewed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS leave_masjid_idx ON staff_leave_requests(masjid_id);
CREATE INDEX IF NOT EXISTS leave_staff_idx  ON staff_leave_requests(staff_id);
ALTER TABLE staff_leave_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "admin can manage leave" ON staff_leave_requests;
CREATE POLICY "admin can manage leave" ON staff_leave_requests
  FOR ALL USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary']))
  WITH CHECK (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','secretary']));
DROP POLICY IF EXISTS "staff can view leave" ON staff_leave_requests;
CREATE POLICY "staff can view leave" ON staff_leave_requests
  FOR SELECT USING (get_my_role(masjid_id) = ANY (ARRAY['masjid_admin','treasurer','secretary']));
