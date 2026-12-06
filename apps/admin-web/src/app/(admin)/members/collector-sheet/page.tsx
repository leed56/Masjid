import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { MONTH_NAMES } from '@masjidhub/config'
import { formatLKR } from '@masjidhub/utils'
import { PrintButton } from './PrintButton'

export default async function CollectorSheetPage({
  searchParams,
}: { searchParams: { year?: string; month?: string; area?: string } }) {
  const supabase  = await createClient()
  const [{ t }, masjidId] = await Promise.all([getServerT(), getActiveMasjidId()])
  const { data: mjRow } = await supabase.from('masjids').select('name, address, phone').eq('id', masjidId).maybeSingle()
  const masjid    = (mjRow as any) ?? {}

  const now   = new Date()
  const year  = Number(searchParams.year  ?? now.getFullYear())
  const month = Number(searchParams.month ?? now.getMonth() + 1)
  const areaFilter = searchParams.area ?? 'all'

  const { data: areas } = await supabase
    .from('masjid_areas').select('id, name').eq('masjid_id', masjidId).order('sort_order')

  // Unpaid fees with member + area info
  let q = supabase
    .from('member_monthly_fees')
    .select('id, amount_due, amount_paid, status, members(id, full_name, member_code, phone, house_no, building_name, landmark, floor_no, area_id, masjid_areas(name))')
    .eq('masjid_id', masjidId)
    .eq('year', year).eq('month', month)
    .in('status', ['unpaid', 'overdue', 'partially_paid'])

  const { data: fees } = await q

  // Group by area
  const grouped: Record<string, { areaName: string; rows: typeof fees }> = {}
  for (const f of fees ?? []) {
    const m = f.members as any
    const areaId   = m?.area_id ?? '__none__'
    const areaName = (m?.masjid_areas as any)?.name ?? 'No Area Assigned'
    if (areaFilter !== 'all' && areaId !== areaFilter) continue
    if (!grouped[areaId]) grouped[areaId] = { areaName, rows: [] }
    grouped[areaId].rows!.push(f)
  }

  // Sort groups by area sort_order
  const sortedGroups = Object.entries(grouped).sort(([aId], [bId]) => {
    const ai = (areas ?? []).findIndex(a => a.id === aId)
    const bi = (areas ?? []).findIndex(a => a.id === bId)
    return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi)
  })

  const filteredRows = sortedGroups.flatMap(([, g]) => g.rows ?? [])
  const rowBalance = (r: { amount_due: number; amount_paid?: number | null }) =>
    Math.max(0, Number(r.amount_due ?? 0) - Number(r.amount_paid ?? 0))
  const totalDue   = filteredRows.reduce((s, f) => s + rowBalance(f), 0)
  const monthLabel = `${MONTH_NAMES[month - 1]} ${year}`
  const printDate  = now.toLocaleDateString('en-LK', { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <div>
      {/* Controls — hidden on print */}
      <div className="no-print" style={{ display: 'flex', gap: 12, marginBottom: 20, alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <form method="GET" style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>Month</label>
            <select name="month" style={sel} defaultValue={month}>
              {MONTH_NAMES.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>Year</label>
            <select name="year" style={sel} defaultValue={year}>
              {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 12, color: 'var(--color-text-secondary)', display: 'block', marginBottom: 4 }}>{t('mem_area')}</label>
            <select name="area" style={sel} defaultValue={areaFilter}>
              <option value="all">{t('mem_all_areas')}</option>
              {(areas ?? []).map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
          <button type="submit" style={filterBtn}>{t('btn_filter')}</button>
        </form>
        <PrintButton />
      </div>

      {/* ── PRINTABLE SHEET ── */}
      <div id="print-area">
        <style>{`
          @media print {
            .no-print { display: none !important; }
            body { font-family: Arial, sans-serif; font-size: 11pt; }
            table { page-break-inside: auto; }
            tr { page-break-inside: avoid; }
            .area-section { page-break-inside: avoid; margin-bottom: 24pt; }
          }
        `}</style>

        {/* Header */}
        <div style={{ borderBottom: '2px solid #1a7a4a', paddingBottom: 10, marginBottom: 16 }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: '#1a7a4a' }}>{masjid.name ?? 'Masjid'}</div>
          {masjid.address && <div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>{masjid.address}</div>}
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 700 }}>{t('col_sheet_title')} — {monthLabel}</div>
            <div style={{ fontSize: 12, color: '#666' }}>{printDate}</div>
          </div>
          <div style={{ display: 'flex', gap: 20, marginTop: 6, fontSize: 13 }}>
            <span>{t('col_unpaid')}: <strong>{filteredRows.length} {t('gen_members')}</strong></span>
            <span>{t('col_grand_total')}: <strong>{formatLKR(totalDue)}</strong></span>
            {areaFilter !== 'all' && <span>{t('mem_area')}: <strong>{(areas ?? []).find(a => a.id === areaFilter)?.name}</strong></span>}
          </div>
        </div>

        {/* Area sections */}
        {sortedGroups.length === 0 && (
          <p style={{ textAlign: 'center', color: '#666', padding: 40 }}>No unpaid members for {monthLabel}.</p>
        )}

        {sortedGroups.map(([areaId, { areaName, rows }]) => (
          <div key={areaId} className="area-section" style={{ marginBottom: 28 }}>
            {/* Area heading */}
            <div style={{ background: '#1a7a4a', color: 'white', padding: '6px 12px', borderRadius: '6px 6px 0 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 700, fontSize: 13 }}>📍 {areaName}</span>
              <span style={{ fontSize: 12 }}>{rows!.length} unpaid · {formatLKR(rows!.reduce((s, r) => s + rowBalance(r), 0))}</span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse', border: '1px solid #e5e7eb', borderTop: 'none' }}>
              <thead>
                <tr style={{ background: '#f9fafb' }}>
                  <th style={th}>#</th>
                  <th style={th}>{t('mem_full_name')}</th>
                  <th style={th}>{t('mem_location')}</th>
                  <th style={th}>{t('mem_phone')}</th>
                  <th style={th}>{t('mem_fee')}</th>
                  <th style={th}>{t('mem_status')}</th>
                  <th style={{ ...th, width: 80 }}>{t('col_signature')}</th>
                </tr>
              </thead>
              <tbody>
                {rows!.map((f, i) => {
                  const m = f.members as any
                  const locationParts = [m?.house_no, m?.building_name, m?.floor_no, m?.landmark].filter(Boolean)
                  return (
                    <tr key={f.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                      <td style={td}>{i + 1}</td>
                      <td style={{ ...td, fontWeight: 600 }}>
                        {m?.full_name}
                        <div style={{ fontSize: 10, color: '#6b7280', fontWeight: 400 }}>{m?.member_code}</div>
                      </td>
                      <td style={{ ...td, fontSize: 12 }}>
                        {locationParts.length ? locationParts.join(', ') : '—'}
                      </td>
                      <td style={{ ...td, fontSize: 12 }}>{m?.phone ?? '—'}</td>
                      <td style={{ ...td, fontWeight: 700 }}>{formatLKR(rowBalance(f))}</td>
                      <td style={td}>
                        <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: f.status === 'overdue' ? '#fee2e2' : '#fef3c7', color: f.status === 'overdue' ? '#dc2626' : '#d97706' }}>
                          {f.status.toUpperCase()}
                        </span>
                      </td>
                      <td style={{ ...td, borderLeft: '1px solid #e5e7eb' }}>&nbsp;</td>
                    </tr>
                  )
                })}
                {/* Area total row */}
                <tr style={{ background: '#f0fdf4', borderTop: '2px solid #86efac' }}>
                  <td colSpan={4} style={{ ...td, fontWeight: 700, fontSize: 12 }}>{t('col_area_total')}</td>
                  <td style={{ ...td, fontWeight: 800, color: '#1a7a4a' }}>{formatLKR(rows!.reduce((s, r) => s + rowBalance(r), 0))}</td>
                  <td /><td />
                </tr>
              </tbody>
            </table>
          </div>
        ))}

        {/* Grand total */}
        {sortedGroups.length > 0 && (
          <div style={{ border: '2px solid #1a7a4a', borderRadius: 8, padding: '10px 16px', display: 'flex', justifyContent: 'space-between', marginTop: 12 }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>{t('col_grand_total')} — {monthLabel}</span>
            <span style={{ fontWeight: 800, fontSize: 16, color: '#1a7a4a' }}>{formatLKR(totalDue)}</span>
          </div>
        )}
      </div>
    </div>
  )
}

const sel: React.CSSProperties     = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 12px', fontSize: 13, background: 'white' }
const filterBtn: React.CSSProperties = { background: 'var(--color-deep-teal)', color: 'white', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, cursor: 'pointer' }
const printBtn: React.CSSProperties  = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }
const th: React.CSSProperties = { padding: '7px 10px', fontSize: 11, fontWeight: 700, color: '#374151', textAlign: 'left', borderBottom: '1px solid #e5e7eb' }
const td: React.CSSProperties = { padding: '8px 10px', fontSize: 12 }
