import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import Link from 'next/link'
import { WELFARE_CATEGORIES } from '@/components/members/welfare-categories'
import { PrintButton } from './PrintButton'

export default async function WelfareReportPage() {
  const supabase     = await createClient()
  const masjidId     = await getActiveMasjidId()
  const { data: mjRow } = await supabase.from('masjids').select('name, address, phone').eq('id', masjidId).maybeSingle()
  const masjid       = (mjRow as any) ?? {}

  const { data: members } = await supabase
    .from('members')
    .select('id, full_name, member_code, phone, whatsapp, gender, welfare_categories, house_no, building_name, floor_no, landmark, address, district, area_id, masjid_areas(name), notes')
    .eq('masjid_id', masjidId)
    .eq('status', 'active')
    .not('welfare_categories', 'eq', '{}')
    .order('full_name')

  const printDate = new Date().toLocaleDateString('en-LK', { day: 'numeric', month: 'long', year: 'numeric' })

  // Group members by welfare category (a member can appear in multiple groups)
  const grouped = WELFARE_CATEGORIES.map(cat => ({
    cat,
    members: (members ?? []).filter(m =>
      ((m.welfare_categories ?? []) as string[]).includes(cat.value)
    ),
  })).filter(g => g.members.length > 0)

  const totalUnique = (members ?? []).length

  return (
    <div>
      {/* Controls — hidden on print */}
      <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
        <div>
          <Link href="/members" style={{ color: 'var(--color-text-secondary)', fontSize: 13, textDecoration: 'none' }}>← Members</Link>
          <h1 style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>Welfare & Support Report</h1>
        </div>
        <PrintButton label="Print Report" />
      </div>

      {/* Summary chips — screen only */}
      <div className="no-print" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
        <div style={{ background: 'white', borderRadius: 10, padding: '10px 18px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', fontSize: 13 }}>
          <span style={{ color: 'var(--color-text-secondary)' }}>Total welfare members</span>
          <span style={{ fontWeight: 800, fontSize: 20, color: 'var(--color-deep-teal)', marginLeft: 10 }}>{totalUnique}</span>
        </div>
        {grouped.map(({ cat, members: ms }) => (
          <div key={cat.value} style={{ background: cat.badge.bg, borderRadius: 10, padding: '10px 18px', fontSize: 13 }}>
            <span style={{ color: cat.badge.text, fontWeight: 600 }}>{cat.icon} {cat.label}</span>
            <span style={{ fontWeight: 800, fontSize: 20, color: cat.badge.text, marginLeft: 10 }}>{ms.length}</span>
          </div>
        ))}
      </div>

      {/* ── PRINTABLE REPORT ── */}
      <div id="print-area">
        <style>{`
          @media print {
            .no-print { display: none !important; }
            body { font-family: Arial, sans-serif; font-size: 10pt; color: #000; }
            .category-section { page-break-inside: avoid; margin-bottom: 28pt; }
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; }
          }
        `}</style>

        {/* Report header */}
        <div style={{ borderBottom: '3px solid #1a7a4a', paddingBottom: 12, marginBottom: 20 }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: '#1a7a4a' }}>{masjid.name ?? 'Masjid'}</div>
          {masjid.address && <div style={{ fontSize: 12, color: '#555', marginTop: 2 }}>{masjid.address}</div>}
          {masjid.phone   && <div style={{ fontSize: 12, color: '#555' }}>{masjid.phone}</div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
            <div style={{ fontSize: 16, fontWeight: 700 }}>Welfare & Support Member Report</div>
            <div style={{ fontSize: 12, color: '#666' }}>Date: {printDate}</div>
          </div>
          <div style={{ fontSize: 13, color: '#444', marginTop: 4 }}>
            Total welfare members: <strong>{totalUnique}</strong>
            {grouped.map(({ cat, members: ms }) => (
              <span key={cat.value} style={{ marginLeft: 16 }}>{cat.icon} {cat.label}: <strong>{ms.length}</strong></span>
            ))}
          </div>
        </div>

        {grouped.length === 0 && (
          <div style={{ textAlign: 'center', padding: 60, color: '#666' }}>
            <div style={{ fontSize: 32, marginBottom: 10 }}>🤲</div>
            <div style={{ fontWeight: 600 }}>No welfare categories assigned yet</div>
            <div style={{ fontSize: 13, marginTop: 6 }}>
              Edit member profiles and select categories under "Welfare & Support Categories".
            </div>
          </div>
        )}

        {grouped.map(({ cat, members: ms }) => (
          <div key={cat.value} className="category-section" style={{ marginBottom: 32 }}>
            {/* Category heading */}
            <div style={{ background: cat.badge.text, color: 'white', padding: '8px 14px', borderRadius: '8px 8px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: 14 }}>{cat.icon}  {cat.label}</span>
              <span style={{ fontSize: 12, opacity: 0.9 }}>{ms.length} member{ms.length !== 1 ? 's' : ''} · {cat.description}</span>
            </div>

            <table style={{ width: '100%', borderCollapse: 'collapse', border: `1px solid ${cat.badge.text}`, borderTop: 'none' }}>
              <thead>
                <tr style={{ background: cat.badge.bg }}>
                  <th style={th}>#</th>
                  <th style={th}>Name</th>
                  <th style={th}>Code</th>
                  <th style={th}>Area / Location</th>
                  <th style={th}>Contact</th>
                  <th style={th}>Other Categories</th>
                  <th style={th}>Notes</th>
                </tr>
              </thead>
              <tbody>
                {ms.map((m, i) => {
                  const area    = (m.masjid_areas as any)?.name
                  const locParts = [m.house_no, m.building_name, m.floor_no, m.landmark, m.address].filter(Boolean)
                  const otherCats = ((m.welfare_categories ?? []) as string[])
                    .filter(c => c !== cat.value)
                    .map(c => WELFARE_CATEGORIES.find(x => x.value === c)?.icon + ' ' + WELFARE_CATEGORIES.find(x => x.value === c)?.label)
                    .filter(Boolean)
                  return (
                    <tr key={m.id} style={{ borderBottom: `1px solid ${cat.badge.bg}`, background: i % 2 === 0 ? 'white' : '#fafafa' }}>
                      <td style={td}>{i + 1}</td>
                      <td style={{ ...td, fontWeight: 700 }}>{m.full_name}</td>
                      <td style={{ ...td, fontSize: 11, color: '#6b7280' }}>{m.member_code}</td>
                      <td style={{ ...td, fontSize: 12 }}>
                        {area && <div style={{ fontWeight: 600, color: cat.badge.text, marginBottom: 2 }}>{area}</div>}
                        {locParts.length ? locParts.join(', ') : <span style={{ color: '#9ca3af' }}>—</span>}
                        {m.district && <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 1 }}>{m.district}</div>}
                      </td>
                      <td style={{ ...td, fontSize: 12 }}>
                        {m.phone    && <div>📞 {m.phone}</div>}
                        {m.whatsapp && <div>💬 {m.whatsapp}</div>}
                        {!m.phone && !m.whatsapp && <span style={{ color: '#9ca3af' }}>—</span>}
                      </td>
                      <td style={{ ...td, fontSize: 11 }}>
                        {otherCats.length ? otherCats.join(', ') : <span style={{ color: '#d1d5db' }}>—</span>}
                      </td>
                      <td style={{ ...td, fontSize: 11, color: '#555', fontStyle: m.notes ? 'normal' : 'italic' }}>
                        {m.notes || <span style={{ color: '#d1d5db' }}>—</span>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ))}

        {/* Footer */}
        {grouped.length > 0 && (
          <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 12, marginTop: 8, fontSize: 11, color: '#9ca3af', display: 'flex', justifyContent: 'space-between' }}>
            <span>MasjidHub LK — Confidential welfare record. For internal masjid board use only.</span>
            <span>Printed: {printDate}</span>
          </div>
        )}
      </div>
    </div>
  )
}

const th: React.CSSProperties = { padding: '7px 12px', fontSize: 11, fontWeight: 700, textAlign: 'left', borderBottom: '1px solid rgba(0,0,0,0.1)' }
const td: React.CSSProperties = { padding: '9px 12px', verticalAlign: 'top', fontSize: 13 }
