import { AdminShell } from '@/components/layout/AdminShell'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getMasjidScope } from '@/lib/active-masjid'
import { computeBilling, ensureTrialStarted } from '@/lib/billing'
import { redirect } from 'next/navigation'

export const maxDuration = 60

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient()
  const { data: superRow } = await admin.from('super_admins').select('id').eq('id', user.id).maybeSingle()
  const isSuperAdmin = !!superRow

  const { masjids, activeId, isMulti } = await getMasjidScope()
  const activeMasjid = masjids.find(m => m.id === activeId)
  const masjidName = activeMasjid?.name ?? ''
  const masjidLogo = activeMasjid?.logo_url ?? ''

  // Start the 30-day Pro trial on first login, then compute the (notification-only) billing state
  const sub = activeId ? await ensureTrialStarted(admin, activeId) : null
  const billing = computeBilling(sub, Date.now())

  return (
    <AdminShell user={user} isSuperAdmin={isSuperAdmin} masjids={masjids} activeId={activeId} isMulti={isMulti} masjidName={masjidName} masjidLogo={masjidLogo} billing={billing}>
      {children}
    </AdminShell>
  )
}
