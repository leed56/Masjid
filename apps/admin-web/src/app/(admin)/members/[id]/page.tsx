import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { formatDate, formatLKR } from '@masjidhub/utils'
import { WELFARE_CATEGORIES } from '@/components/members/welfare-categories'
import type { Member, MemberMonthlyFee } from '@masjidhub/types'

export default async function MemberDetailPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()
  const admin    = createAdminClient()

  const [{ data: member }, { data: fees }, { count: appLinkCount }] = await Promise.all([
    supabase
      .from('members')
      .select('*, masjid_areas(name)')
      .eq('id', params.id)
      .single(),
    supabase
      .from('member_monthly_fees')
      .select('*')
      .eq('member_id', params.id)
      .order('year', { ascending: false })
      .order('month', { ascending: false })
      .limit(36),
    admin
      .from('member_app_links')
      .select('*', { count: 'exact', head: true })
      .eq('member_id', params.id),
  ])

  const appLinked = (appLinkCount ?? 0) > 0

  if (!member) notFound()

  const m          = member as Member & { masjid_areas: { name: string } | null }
  const feeRows    = (fees ?? []) as MemberMonthlyFee[]
  const outstanding = feeRows
    .filter(f => ['unpaid', 'partially_paid', 'overdue'].includes(f.status))
    .reduce((sum, f) => sum + (f.amount_due - f.amount_paid), 0)
  const totalPaid  = feeRows.filter(f => f.status === 'paid').length
  const welfare    = ((m as any).welfare_categories ?? []) as string[]

  const locationParts = [
    (m as any).house_no,
    (m as any).building_name,
    (m as any).floor_no,
    (m as any).landmark,
    m.address,
  ].filter(Boolean)

  return (
    <div style={{ maxWidth: 1160 }}>

      {/* ── Header ── */}
      <div style={{ background: 'white', borderRadius: 14, padding: '20px 24px', marginBottom: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            <Link href="/members" style={{ color: 'var(--color-text-secondary)', fontSize: 13, textDecoration: 'none' }}>← Members</Link>
            <h1 style={{ fontSize: 24, fontWeight: 800, marginTop: 6, marginBottom: 4 }}>{m.full_name}</h1>
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              <span style={{ fontSize: 13, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{m.member_code}</span>
              <StatusBadge status={m.status} />
              <span title={appLinked ? 'This member has signed into the mobile app' : 'Member has not signed into the app. They log in with the phone number on file.'}
                style={{ background: appLinked ? '#dcfce7' : '#f3f4f6', color: appLinked ? '#166534' : '#6b7280', padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                {appLinked ? '📱 App linked' : '📱 Not on app'}
              </span>
              {(m as any).masjid_areas?.name && (
                <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                  📍 {(m as any).masjid_areas.name}
                </span>
              )}
              {/* Welfare badges */}
              {welfare.map(c => {
                const cat = WELFARE_CATEGORIES.find(x => x.value === c)
                if (!cat) return null
                return (
                  <span key={c} title={cat.description}
                    style={{ background: cat.badge.bg, color: cat.badge.text, padding: '3px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                    {cat.icon} {cat.label}
                  </span>
                )
              })}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
            {m.whatsapp && (
              <a href={`https://wa.me/94${m.whatsapp.replace(/\D/g, '').slice(-9)}`} target="_blank" rel="noreferrer"
                style={{ background: '#dcfce7', color: '#16a34a', padding: '9px 16px', borderRadius: 8, textDecoration: 'none', fontSize: 13, fontWeight: 700 }}>
                WhatsApp
              </a>
            )}
            <a href={`/portal?code=${encodeURIComponent(m.member_code)}`} target="_blank" rel="noreferrer"
              style={{ background: '#e0f2fe', color: '#0369a1', padding: '9px 16px', borderRadius: 8, textDecoration: 'none', fontSize: 13, fontWeight: 700 }}>
              🔗 Portal Link
            </a>
            <Link href={`/members/${m.id}/edit`}
              style={{ background: 'var(--color-primary-green)', color: 'white', padding: '9px 20px', borderRadius: 8, textDecoration: 'none', fontSize: 14, fontWeight: 600 }}>
              Edit
            </Link>
          </div>
        </div>

        {/* Summary stats bar */}
        <div style={{ display: 'flex', gap: 0, marginTop: 20, borderTop: '1px solid var(--color-neutral-light)', paddingTop: 16 }}>
          {[
            { label: 'Monthly Fee',   value: formatLKR(m.monthly_fee_amount), color: 'var(--color-deep-teal)' },
            { label: 'Outstanding',   value: formatLKR(outstanding), color: outstanding > 0 ? 'var(--color-danger)' : 'var(--color-primary-green)' },
            { label: 'Months Paid',   value: `${totalPaid}`, color: 'var(--color-primary-green)' },
            { label: 'Registered',    value: formatDate(m.registered_date), color: 'var(--color-text-primary)' },
            { label: 'Fee Category',  value: m.fee_category, color: 'var(--color-text-primary)' },
          ].map((s, i) => (
            <div key={i} style={{ flex: 1, paddingRight: 20, borderRight: i < 4 ? '1px solid var(--color-neutral-light)' : 'none', paddingLeft: i > 0 ? 20 : 0 }}>
              <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 4 }}>{s.label}</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: s.color }}>{s.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Cards grid ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>

        <InfoCard title="Contact">
          <ContactRow icon="📞" label="Phone"    value={m.phone}    href={m.phone ? `tel:${m.phone}` : undefined} />
          <ContactRow icon="💬" label="WhatsApp" value={m.whatsapp} href={m.whatsapp ? `https://wa.me/94${m.whatsapp.replace(/\D/g, '').slice(-9)}` : undefined} external />
          <ContactRow icon="✉️" label="Email"    value={m.email}    href={m.email ? `mailto:${m.email}` : undefined} />
          {m.nic && <ContactRow icon="🪪" label="NIC" value={m.nic} />}
          {m.occupation && <ContactRow icon="💼" label="Occupation" value={m.occupation} />}
        </InfoCard>

        <InfoCard title="Location">
          {locationParts.length > 0 ? (
            <div style={{ fontSize: 14, color: 'var(--color-text-primary)', lineHeight: 1.8 }}>
              {locationParts.map((p, i) => <div key={i}>{p}</div>)}
            </div>
          ) : (
            <p style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>No address recorded.</p>
          )}
          {m.district && (
            <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--color-neutral-light)', fontSize: 13, color: 'var(--color-text-secondary)' }}>
              District: <strong>{m.district}</strong>
            </div>
          )}
        </InfoCard>

        {/* Welfare card — only shown if categories exist */}
        {welfare.length > 0 && (
          <InfoCard title="Welfare & Support">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {welfare.map(c => {
                const cat = WELFARE_CATEGORIES.find(x => x.value === c)
                if (!cat) return null
                return (
                  <div key={c} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, background: cat.badge.bg, borderRadius: 10, padding: '10px 12px' }}>
                    <span style={{ fontSize: 20 }}>{cat.icon}</span>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 13, color: cat.badge.text }}>{cat.label}</div>
                      <div style={{ fontSize: 12, color: cat.badge.text, opacity: 0.8, marginTop: 2 }}>{cat.description}</div>
                    </div>
                  </div>
                )
              })}
            </div>
          </InfoCard>
        )}

        {/* Notes card — only shown if notes exist */}
        {m.notes && (
          <InfoCard title="Notes">
            <p style={{ fontSize: 14, color: 'var(--color-text-primary)', lineHeight: 1.7, margin: 0 }}>{m.notes}</p>
          </InfoCard>
        )}

      </div>

      {/* ── Fee history ── */}
      <div style={{ background: 'white', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-neutral-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontWeight: 700, fontSize: 15 }}>Fee History</span>
          {outstanding > 0 && (
            <span style={{ background: '#fee2e2', color: '#dc2626', padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
              {formatLKR(outstanding)} outstanding
            </span>
          )}
        </div>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ background: 'var(--color-light-cream)' }}>
              {['Month', 'Due', 'Paid', 'Balance', 'Status', 'Paid On'].map(h => (
                <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 12, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {feeRows.map((f, i) => {
              const balance = f.amount_due - f.amount_paid
              return (
                <tr key={f.id} style={{ borderTop: i > 0 ? '1px solid var(--color-neutral-light)' : undefined, background: f.status === 'overdue' ? '#fff5f5' : undefined }}>
                  <td style={td}><strong>{monthLabel(f.year, f.month)}</strong></td>
                  <td style={td}>{formatLKR(f.amount_due)}</td>
                  <td style={td}>{formatLKR(f.amount_paid)}</td>
                  <td style={{ ...td, color: balance > 0 ? 'var(--color-danger)' : '#16a34a', fontWeight: 600 }}>
                    {balance > 0 ? `-${formatLKR(balance)}` : formatLKR(0)}
                  </td>
                  <td style={td}><FeeStatusBadge status={f.status} /></td>
                  <td style={{ ...td, color: 'var(--color-text-secondary)', fontSize: 12 }}>
                    {(f as any).paid_date ? formatDate((f as any).paid_date) : '—'}
                  </td>
                </tr>
              )
            })}
            {feeRows.length === 0 && (
              <tr><td colSpan={6} style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-secondary)' }}>No fee records yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function InfoCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontWeight: 700, marginBottom: 14, fontSize: 14, color: 'var(--color-deep-teal)' }}>{title}</div>
      {children}
    </div>
  )
}

function ContactRow({ icon, label, value, href, external }: { icon: string; label: string; value?: string | null; href?: string; external?: boolean }) {
  if (!value) return null
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 0', borderBottom: '1px solid var(--color-neutral-light)' }}>
      <span style={{ fontSize: 15, width: 22, flexShrink: 0 }}>{icon}</span>
      <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', width: 72, flexShrink: 0 }}>{label}</span>
      {href
        ? <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}
            style={{ fontSize: 14, color: 'var(--color-primary-green)', textDecoration: 'none', fontWeight: 500 }}>{value}</a>
        : <span style={{ fontSize: 14, fontWeight: 500 }}>{value}</span>
      }
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    active:   ['#dcfce7', '#166534'],
    inactive: ['#f3f4f6', '#6b7280'],
    exempted: ['#fef3c7', '#92400e'],
    deceased: ['#fee2e2', '#991b1b'],
    moved:    ['#e0f2fe', '#0369a1'],
  }
  const [bg, color] = map[status] ?? ['#f3f4f6', '#374151']
  return <span style={{ background: bg, color, padding: '3px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>{status}</span>
}

function FeeStatusBadge({ status }: { status: string }) {
  const map: Record<string, { bg: string; text: string }> = {
    paid:           { bg: '#dcfce7', text: '#166534' },
    unpaid:         { bg: '#fee2e2', text: '#991b1b' },
    overdue:        { bg: '#fef2f2', text: '#b91c1c' },
    partially_paid: { bg: '#fef3c7', text: '#92400e' },
    waived:         { bg: '#f3f4f6', text: '#6b7280' },
    sponsored:      { bg: '#e0f2fe', text: '#0369a1' },
  }
  const c = map[status] ?? { bg: '#f3f4f6', text: '#374151' }
  return <span style={{ background: c.bg, color: c.text, padding: '2px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{status.replace(/_/g, ' ')}</span>
}

function monthLabel(year: number, month: number) {
  return new Date(year, month - 1).toLocaleString('en', { month: 'short', year: 'numeric' })
}

const td: React.CSSProperties = { padding: '11px 16px' }
