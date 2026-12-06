-- ============================================================
-- Member app identity: phone-OTP -> members linkage + member-scoped RLS
-- ============================================================

-- Link table: an auth user (logged in by phone) -> their members row(s)
CREATE TABLE IF NOT EXISTS member_app_links (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  member_id  uuid NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  masjid_id  uuid NOT NULL REFERENCES masjids(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, member_id)
);
CREATE INDEX IF NOT EXISTS member_app_links_user_idx   ON member_app_links(user_id);
CREATE INDEX IF NOT EXISTS member_app_links_member_idx ON member_app_links(member_id);

ALTER TABLE member_app_links ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "own links" ON member_app_links;
CREATE POLICY "own links" ON member_app_links FOR SELECT USING (user_id = auth.uid());

-- Normalize a phone to its last 9 digits (handles 0xx vs +94xx vs 94xx)
CREATE OR REPLACE FUNCTION public.normalize_phone(p text)
RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT right(regexp_replace(coalesce(p, ''), '\D', '', 'g'), 9);
$$;

-- member_ids linked to the current auth user
CREATE OR REPLACE FUNCTION public.get_my_member_ids()
RETURNS setof uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT member_id FROM member_app_links WHERE user_id = auth.uid();
$$;

-- masjids of the members linked to the current auth user
CREATE OR REPLACE FUNCTION public.get_my_member_masjid_ids()
RETURNS setof uuid LANGUAGE sql STABLE SECURITY DEFINER AS $$
  SELECT DISTINCT masjid_id FROM member_app_links WHERE user_id = auth.uid();
$$;

-- Called after phone OTP verify: link the auth user's phone to matching members
CREATE OR REPLACE FUNCTION public.claim_member()
RETURNS setof members LANGUAGE plpgsql SECURITY DEFINER AS $$
DECLARE
  my_phone text;
BEGIN
  SELECT normalize_phone(phone) INTO my_phone FROM auth.users WHERE id = auth.uid();
  IF my_phone IS NULL OR length(my_phone) < 7 THEN
    RETURN;
  END IF;

  INSERT INTO member_app_links (user_id, member_id, masjid_id)
  SELECT auth.uid(), m.id, m.masjid_id
  FROM members m
  WHERE normalize_phone(m.phone) = my_phone
    AND m.status = 'active'
  ON CONFLICT (user_id, member_id) DO NOTHING;

  RETURN QUERY
    SELECT m.* FROM members m
    JOIN member_app_links l ON l.member_id = m.id
    WHERE l.user_id = auth.uid();
END;
$$;

-- Member can update only their own contact fields
CREATE OR REPLACE FUNCTION public.update_my_profile(
  p_member_id uuid, p_phone text, p_email text, p_whatsapp text, p_address text
) RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM member_app_links WHERE user_id = auth.uid() AND member_id = p_member_id) THEN
    RAISE EXCEPTION 'not your record';
  END IF;
  UPDATE members SET
    phone    = coalesce(nullif(p_phone, ''), phone),
    email    = coalesce(nullif(p_email, ''), email),
    whatsapp = coalesce(nullif(p_whatsapp, ''), whatsapp),
    address  = coalesce(nullif(p_address, ''), address),
    updated_at = now()
  WHERE id = p_member_id;
END;
$$;

-- ── Additive member-scoped SELECT policies (existing staff policies untouched) ──
DROP POLICY IF EXISTS "member can view own record" ON members;
CREATE POLICY "member can view own record" ON members
  FOR SELECT USING (id IN (SELECT get_my_member_ids()));

DROP POLICY IF EXISTS "member can view own fees" ON member_monthly_fees;
CREATE POLICY "member can view own fees" ON member_monthly_fees
  FOR SELECT USING (member_id IN (SELECT get_my_member_ids()));

DROP POLICY IF EXISTS "member can view own payments" ON payments;
CREATE POLICY "member can view own payments" ON payments
  FOR SELECT USING (member_id IN (SELECT get_my_member_ids()));

DROP POLICY IF EXISTS "member can view own receipts" ON receipts;
CREATE POLICY "member can view own receipts" ON receipts
  FOR SELECT USING (member_id IN (SELECT get_my_member_ids()));

DROP POLICY IF EXISTS "member can view masjid announcements" ON announcements;
CREATE POLICY "member can view masjid announcements" ON announcements
  FOR SELECT USING (masjid_id IN (SELECT get_my_member_masjid_ids()));

DROP POLICY IF EXISTS "member can view janaza" ON janaza_announcements;
CREATE POLICY "member can view janaza" ON janaza_announcements
  FOR SELECT USING (masjid_id IN (SELECT get_my_member_masjid_ids()));

DROP POLICY IF EXISTS "member can view jumma" ON jumma_programs;
CREATE POLICY "member can view jumma" ON jumma_programs
  FOR SELECT USING (masjid_id IN (SELECT get_my_member_masjid_ids()));

DROP POLICY IF EXISTS "member can view ramadan" ON ramadan_programs;
CREATE POLICY "member can view ramadan" ON ramadan_programs
  FOR SELECT USING (masjid_id IN (SELECT get_my_member_masjid_ids()));
