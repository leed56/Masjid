import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { MONTH_NAMES } from '@masjidhub/config'
import { DashboardClient } from './DashboardClient'

export default async function DashboardPage() {
  const supabase = await createClient()
  const admin = createAdminClient()
  const mid = await getActiveMasjidId()

  const now   = new Date()
  const year  = now.getFullYear()
  const month = now.getMonth() + 1

  const monthStart = `${year}-${String(month).padStart(2, '0')}-01`
  const nextMonth  = month === 12 ? `${year + 1}-01-01` : `${year}-${String(month + 1).padStart(2, '0')}-01`
  const todayStr   = now.toISOString().split('T')[0]

  const [
    { count: totalMembers },
    { count: pendingSlips },
    { data: feeSummary },
    { data: funds },
    { data: recentPayments },
    { data: recentExpenses },
    { data: recentAnnouncements },
    { data: welfareRaw },
    { data: masjidRaw },
    { data: collectionsMonth },
    { data: billsRaw },
    { count: pendingLeave },
    { data: inKindRaw },
    { data: leavesRaw },
  ] = await Promise.all([
    supabase.from('members').select('*', { count: 'exact', head: true }).eq('masjid_id', mid).eq('status', 'active'),
    supabase.from('payments').select('*', { count: 'exact', head: true }).eq('masjid_id', mid).eq('status', 'pending'),
    supabase.from('member_monthly_fees').select('status, amount_due, amount_paid').eq('masjid_id', mid).eq('year', year).eq('month', month),
    supabase.from('funds').select('name, current_balance, is_restricted').eq('masjid_id', mid).eq('status', 'active').order('current_balance', { ascending: false }),
    supabase.from('payments').select('amount, payment_date, members(full_name)').eq('masjid_id', mid).eq('status', 'approved').order('created_at', { ascending: false }).limit(6),
    supabase.from('expenses').select('amount, category, expense_date').eq('masjid_id', mid).is('deleted_at', null).order('created_at', { ascending: false }).limit(5),
    supabase.from('announcements').select('title, category, priority, created_at').eq('masjid_id', mid).order('created_at', { ascending: false }).limit(4),
    supabase.from('members').select('welfare_categories').eq('masjid_id', mid).eq('status', 'active').not('welfare_categories', 'eq', '{}'),
    admin.from('masjids').select('name, logo_url, profile_complete, subscriptions(plan, status, expires_at)').eq('id', mid).maybeSingle(),
    supabase.from('collections').select('amount').eq('masjid_id', mid).gte('collected_date', monthStart).lt('collected_date', nextMonth),
    supabase.from('bills').select('amount, paid, due_date').eq('masjid_id', mid),
    supabase.from('staff_leave_requests').select('*', { count: 'exact', head: true }).eq('masjid_id', mid).eq('status', 'pending'),
    supabase.from('in_kind_donations').select('estimated_value, quantity').eq('masjid_id', mid),
    supabase.from('staff_leave_requests')
      .select('leave_type, start_date, end_date, days, status, staff(full_name, role)')
      .eq('masjid_id', mid)
      .neq('status', 'rejected')
      .gte('end_date', todayStr)
      .order('start_date', { ascending: true })
      .limit(8),
  ])

  const leaves = (leavesRaw ?? []).map((l: any) => ({
    name:   l.staff?.full_name ?? 'Staff',
    role:   l.staff?.role ?? '',
    type:   l.leave_type,
    start:  l.start_date,
    end:    l.end_date,
    days:   l.days,
    status: l.status,
  }))

  const collectionsThisMonth = (collectionsMonth ?? []).reduce((s, c) => s + Number(c.amount), 0)
  const billsUnpaid  = (billsRaw ?? []).filter(b => !b.paid).reduce((s, b) => s + Number(b.amount), 0)
  const billsOverdue = (billsRaw ?? []).filter(b => !b.paid && b.due_date && b.due_date < (todayStr ?? '')).length
  const inKindValue  = (inKindRaw ?? []).reduce((s, i) => s + Number(i.estimated_value) * Number(i.quantity ?? 1), 0)

  const masjid = (masjidRaw as any) ?? {}
  const sub    = masjid.subscriptions?.[0] ?? masjid.subscriptions ?? null
  const subExpiry = sub?.expires_at ? new Date(sub.expires_at) : null
  const subDaysLeft = subExpiry ? Math.ceil((subExpiry.getTime() - now.getTime()) / 86400000) : null
  const totalFundBalance = (funds ?? []).reduce((s, f) => s + f.current_balance, 0)

  const welfareCounts: Record<string, number> = {}
  for (const m of welfareRaw ?? []) {
    for (const cat of ((m.welfare_categories ?? []) as string[])) {
      welfareCounts[cat] = (welfareCounts[cat] ?? 0) + 1
    }
  }

  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`
  const dateLabel  = now.toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <DashboardClient
      totalMembers={totalMembers ?? 0}
      totalFundBalance={totalFundBalance}
      pendingSlips={pendingSlips ?? 0}
      totalWelfare={(welfareRaw ?? []).length}
      feeRows={feeSummary ?? []}
      funds={funds ?? []}
      recentPayments={(recentPayments ?? []) as any}
      recentExpenses={recentExpenses ?? []}
      recentAnnouncements={(recentAnnouncements ?? []).map((a: any) => ({
        title: a.title,
        type: a.priority === 'urgent' ? 'urgent' : (a.category ?? 'general'),
        created_at: a.created_at,
      }))}
      welfareCounts={welfareCounts}
      masjid={masjid}
      subPlan={sub?.plan ?? 'free'}
      subDaysLeft={subDaysLeft}
      monthLabel={monthLabel}
      dateLabel={dateLabel}
      collectionsThisMonth={collectionsThisMonth}
      billsUnpaid={billsUnpaid}
      billsOverdue={billsOverdue}
      pendingLeave={pendingLeave ?? 0}
      inKindValue={inKindValue}
      leaves={leaves}
    />
  )
}
