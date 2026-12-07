import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { createMember } from '../actions'
import { MemberForm } from '@/components/members/MemberForm'

export default async function AddMemberPage() {
  const supabase = await createClient()
  const [{ t }, masjidId] = await Promise.all([getServerT(), getActiveMasjidId()])

  const [{ data: masjids }, { data: families }, { data: areas }, { data: codes }] = await Promise.all([
    getMyMasjids('id, name, default_monthly_fee'),
    supabase.from('families').select('id, family_name, area').eq('masjid_id', masjidId),
    supabase.from('masjid_areas').select('id, name').eq('masjid_id', masjidId).order('sort_order'),
    supabase.from('members').select('member_code').eq('masjid_id', masjidId),
  ])

  // Suggest the next member code (highest numeric suffix + 1, e.g. M-0042)
  const maxNum = (codes ?? []).reduce((mx, c) => {
    const n = parseInt(String(c.member_code).replace(/\D/g, ''), 10)
    return Number.isFinite(n) && n > mx ? n : mx
  }, 0)
  const nextCode = `M-${String(maxNum + 1).padStart(4, '0')}`

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>{t('mem_add_member')}</h1>
      <MemberForm
        action={createMember}
        masjids={masjids ?? []}
        families={families ?? []}
        areas={areas ?? []}
        nextCode={nextCode}
      />
    </div>
  )
}
