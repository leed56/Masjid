import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import { formatDate } from '@masjidhub/utils'
import { suspendMasjid, activateMasjid } from './actions'
import { computeBilling } from '@/lib/billing'

export default async function SuperAdminPage() {
  // Auth guard — only super_admins
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient()
  const { data: isSuperAdmin } = await admin.from('super_admins').select('id').eq('id', user.id).single()
  if (!isSuperAdmin) redirect('/dashboard')

  const { data: masjids } = await admin
    .from('masjids')
    .select('id, name, type, status, profile_complete, setup_step, email, district, created_at, subscriptions(plan, status, expires_at, trial_pending)')
    .order('created_at', { ascending: false })

  const total    = (masjids ?? []).length
  const active   = (masjids ?? []).filter(m => m.status === 'active').length
  const complete = (masjids ?? []).filter(m => m.profile_complete).length

  const STATUS_COLORS: Record<string, string> = {
    active:    '#16a34a',
    suspended: '#dc2626',
    inactive:  '#9ca3af',
  }

  return (
    <div className="sa-page" style={{ minHeight: '100vh', background: '#f5f5f0' }}>
      {/* Hero header */}
      <div className="sa-toolbar dash-hero" style={{ marginBottom: 24 }}>
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div className="dash-eyebrow" style={{ opacity: 0.85 }}>MasjidHub LK · Platform</div>
            <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: '-0.5px', marginTop: 4 }}>All Masjids</h1>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link href="/super-admin/create" style={{ ...addBtn, background: 'white', color: '#0f5e6b' }}>+ Create Masjid</Link>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="sa-stats" style={{ marginBottom: 28 }}>
        <StatCard label="Total Masjids"        value={total}    color="#0f5e6b" />
        <StatCard label="Active"               value={active}   color="#16a34a" />
        <StatCard label="Profile Complete"     value={complete} color="#1a7a4a" />
        <StatCard label="Incomplete Setup"     value={total - complete} color="#d97706" />
      </div>

      {/* Table */}
      <div className="dash-card table-wrap" style={{ padding: 0 }}>
        <table className="prm-table" style={{ fontSize: 13 }}>
          <thead>
            <tr>
              {['Masjid', 'District', 'Plan', 'Billing', 'Profile', 'Status', 'Created', 'Actions'].map(h => (
                <th key={h} className="prm-th">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(masjids ?? []).map(m => {
              const sub = Array.isArray(m.subscriptions) ? m.subscriptions[0] : m.subscriptions as any
              const bill = computeBilling(sub, Date.now())
              const billDate = sub?.expires_at ? new Date(sub.expires_at).toLocaleDateString('en-LK', { day: 'numeric', month: 'short' }) : ''
              const billUI =
                sub?.trial_pending          ? { t: 'Trial · not started', c: '#92400e', bg: '#fffbeb' } :
                bill.state === 'trial'      ? { t: `Trial · ${bill.daysLeft}d left`, c: '#92400e', bg: '#fffbeb' } :
                bill.state === 'expired'    ? { t: `Expired ${billDate}`, c: '#991b1b', bg: '#fef2f2' } :
                bill.state === 'active'     ? { t: `Until ${billDate}`, c: '#166534', bg: '#dcfce7' } :
                                              { t: '—', c: '#9ca3af', bg: '#f3f4f6' }
              return (
                <tr key={m.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ fontWeight: 600, color: '#111' }}>{m.name}</div>
                    <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 1 }}>{m.type?.replace(/_/g, ' ')}</div>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#6b7280' }}>{m.district ?? '—'}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                      {sub?.plan?.toUpperCase() ?? 'FREE'}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ background: billUI.bg, color: billUI.c, padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {billUI.t}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    {m.profile_complete
                      ? <span style={{ color: '#16a34a', fontWeight: 700, fontSize: 12 }}>✓ Complete</span>
                      : <span style={{ color: '#d97706', fontSize: 12 }}>Step {m.setup_step}/6</span>
                    }
                  </td>
                  <td style={{ padding: '12px 16px' }}>
                    <span style={{ background: (STATUS_COLORS[m.status] ?? '#9ca3af') + '20', color: STATUS_COLORS[m.status] ?? '#9ca3af', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                      {m.status?.toUpperCase()}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', color: '#9ca3af', fontSize: 12 }}>{formatDate(m.created_at)}</td>
                  <td style={{ padding: '12px 16px' }}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Link href={`/super-admin/${m.id}`} style={actionBtn('#0f5e6b')}>Edit</Link>
                      {m.status === 'active'
                        ? <form action={suspendMasjid.bind(null, m.id)}>
                            <button type="submit" style={actionBtnStyle('#dc2626')}>Suspend</button>
                          </form>
                        : <form action={activateMasjid.bind(null, m.id)}>
                            <button type="submit" style={actionBtnStyle('#16a34a')}>Activate</button>
                          </form>
                      }
                    </div>
                  </td>
                </tr>
              )
            })}
            {(masjids ?? []).length === 0 && (
              <tr><td colSpan={8} style={{ textAlign: 'center', padding: 48, color: '#9ca3af' }}>No masjids yet. Create one to get started.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="dash-kpi" style={{ borderTop: `3px solid ${color}`, minWidth: 140 }}>
      <div style={{ fontSize: 11, color: '#6b7280', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.4px' }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 800, color, marginTop: 4, letterSpacing: '-0.5px' }}>{value}</div>
    </div>
  )
}

const addBtn: React.CSSProperties = { background: '#1a7a4a', color: 'white', padding: '11px 22px', borderRadius: 10, textDecoration: 'none', fontSize: 14, fontWeight: 700 }
const actionBtn = (color: string): React.CSSProperties => ({ background: color + '15', color, padding: '4px 10px', borderRadius: 6, textDecoration: 'none', fontSize: 12, fontWeight: 600 })
const actionBtnStyle = (color: string): React.CSSProperties => ({ background: color + '15', color, padding: '4px 10px', borderRadius: 6, border: 'none', fontSize: 12, fontWeight: 600, cursor: 'pointer' })
