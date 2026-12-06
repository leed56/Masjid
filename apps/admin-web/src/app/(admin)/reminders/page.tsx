import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { MONTH_NAMES } from '@masjidhub/config'
import { formatLKR } from '@masjidhub/utils'
import { RemindersClient } from './RemindersClient'

export default async function RemindersPage({
  searchParams,
}: { searchParams: { year?: string; month?: string } }) {
  const supabase     = await createClient()
  const masjidId     = await getActiveMasjidId()
  const { data: mj } = await supabase.from('masjids').select('name').eq('id', masjidId).maybeSingle()
  const masjidName   = (mj as any)?.name ?? 'Masjid'

  const now   = new Date()
  const year  = Number(searchParams.year  ?? now.getFullYear())
  const month = Number(searchParams.month ?? now.getMonth() + 1)

  const { data: fees } = await supabase
    .from('member_monthly_fees')
    .select(`
      id, amount_due, amount_paid, status, reminder_sent_at, reminder_count,
      members(id, full_name, member_code, phone, whatsapp, house_no, building_name, area_id, masjid_areas(name))
    `)
    .eq('masjid_id', masjidId)
    .eq('year', year).eq('month', month)
    .in('status', ['unpaid', 'overdue', 'partially_paid'])
    .order('reminder_sent_at', { ascending: true, nullsFirst: true })

  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`

  return (
    <RemindersClient
      fees={(fees ?? []) as any}
      year={year}
      month={month}
      monthLabel={monthLabel}
      masjidName={masjidName}
    />
  )
}
