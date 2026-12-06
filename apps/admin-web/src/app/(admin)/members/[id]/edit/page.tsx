import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { notFound } from 'next/navigation'
import { updateMember } from '../../actions'
import { MemberForm } from '@/components/members/MemberForm'

export default async function EditMemberPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()

  const [{ data: member }, { data: masjids }, { data: families }] = await Promise.all([
    supabase.from('members').select('*').eq('id', params.id).single(),
    getMyMasjids('id, name, default_monthly_fee'),
    supabase.from('families').select('id, family_name, area'),
  ])

  if (!member) notFound()

  const { data: areas } = await supabase
    .from('masjid_areas')
    .select('id, name')
    .eq('masjid_id', member.masjid_id)
    .order('sort_order')

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 24 }}>Edit Member</h1>
      <MemberForm
        action={updateMember.bind(null, params.id)}
        masjids={masjids ?? []}
        families={families ?? []}
        areas={areas ?? []}
        defaultValues={member}
      />
    </div>
  )
}
