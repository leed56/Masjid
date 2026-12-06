import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { formatLKR, formatDate } from '@masjidhub/utils'
import { createCollection, deleteCollection } from './actions'

const TYPES: { value: string; label: string; icon: string; color: string }[] = [
  { value: 'jumma',         label: 'Jumma Collection',     icon: '🕌', color: '#0F5E6B' },
  { value: 'zakat',         label: 'Zakat',                icon: '💰', color: '#1A7A4A' },
  { value: 'sadaqa',        label: 'Sadaqa',               icon: '🤲', color: '#7c3aed' },
  { value: 'ramadan_staff', label: 'Ramadan Staff Fund',   icon: '🌙', color: '#b45309' },
  { value: 'udhiya',        label: 'Udhiya / Qurbani',     icon: '🐑', color: '#be123c' },
  { value: 'general',       label: 'General Collection',   icon: '📥', color: '#6b7280' },
]
const TYPE_MAP = Object.fromEntries(TYPES.map(t => [t.value, t]))

export default async function CollectionsPage({
  searchParams,
}: { searchParams: { masjid_id?: string; type?: string } }) {
  const supabase = await createClient()
  const [{ data: masjids }, activeMid, { t }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const masjidId = searchParams.masjid_id ?? activeMid ?? masjids?.[0]?.id ?? ''
  const typeFilter = searchParams.type ?? 'all'

  const { data: funds } = await supabase
    .from('funds').select('id, name, masjid_id').eq('status', 'active')

  let query = supabase
    .from('collections')
    .select('*')
    .eq('masjid_id', masjidId)
    .order('collected_date', { ascending: false })
    .limit(200)
  if (typeFilter !== 'all') query = query.eq('type', typeFilter)
  const { data: rows } = await query

  // Totals per type (across all, not filtered)
  const { data: allRows } = await supabase
    .from('collections').select('type, amount').eq('masjid_id', masjidId)
  const totals: Record<string, number> = {}
  for (const r of allRows ?? []) totals[r.type] = (totals[r.type] ?? 0) + Number(r.amount)
  const grandTotal = Object.values(totals).reduce((s, n) => s + n, 0)

  const today = new Date().toISOString().split('T')[0]
  const masjidFunds = (funds ?? []).filter(f => f.masjid_id === masjidId)

  return (
    <div>
      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('dash_eyebrow_income')}</div>
          <h1 className="prm-title">{t('nav_collections')}</h1>
        </div>
        <div style={{ background: 'linear-gradient(125deg,#0F5E6B,#1A7A4A)', color: 'white', borderRadius: 14, padding: '12px 22px', boxShadow: '0 6px 18px rgba(15,94,107,0.22)' }}>
          <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.6px', textTransform: 'uppercase', opacity: 0.85 }}>{t('dash_collected')}</div>
          <div style={{ fontSize: 22, fontWeight: 800, letterSpacing: '-0.4px', marginTop: 2 }}>{formatLKR(grandTotal)}</div>
        </div>
      </div>

      {/* Masjid selector */}
      {(masjids ?? []).length > 1 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {(masjids ?? []).map(m => (
            <a key={m.id} href={`/collections?masjid_id=${m.id}`}
              style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 500, textDecoration: 'none', background: masjidId === m.id ? 'var(--color-deep-teal)' : 'white', color: masjidId === m.id ? 'white' : 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)' }}>
              {m.name}
            </a>
          ))}
        </div>
      )}

      {/* Stat cards per type */}
      <div className="card-grid" style={{ marginBottom: 24 }}>
        {TYPES.map(t => (
          <div key={t.value} className="dash-kpi" style={{ borderLeft: `4px solid ${t.color}` }}>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{t.icon} {t.label}</div>
            <div style={{ fontSize: 19, fontWeight: 800, color: t.color, marginTop: 6, letterSpacing: '-0.3px' }}>{formatLKR(totals[t.value] ?? 0)}</div>
          </div>
        ))}
      </div>

      <div className="form-split">
        {/* Left: list */}
        <div>
          {/* Filter chips */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            <a href={`/collections?masjid_id=${masjidId}`} style={chip(typeFilter === 'all')}>All</a>
            {TYPES.map(t => (
              <a key={t.value} href={`/collections?masjid_id=${masjidId}&type=${t.value}`} style={chip(typeFilter === t.value)}>{t.icon} {t.label}</a>
            ))}
          </div>

          <div className="table-wrap" style={{ background: 'white', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--color-neutral-light)' }}>
                  {['Date', 'Type', 'Title / Donor', 'Amount', ''].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '9px 14px', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(rows ?? []).length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>No collections recorded yet.</td></tr>
                )}
                {(rows ?? []).map(r => {
                  const t = TYPE_MAP[r.type]
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{formatDate(r.collected_date)}</td>
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                        <span style={{ background: '#f3f4f6', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{t?.icon} {t?.label ?? r.type}</span>
                      </td>
                      <td style={{ padding: '9px 14px' }}>
                        {r.title || '—'}
                        {r.donor_name && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{r.donor_name}{r.donor_phone ? ` · ${r.donor_phone}` : ''}</div>}
                      </td>
                      <td style={{ padding: '9px 14px', fontWeight: 700, color: 'var(--color-primary-green)', whiteSpace: 'nowrap' }}>{formatLKR(r.amount)}</td>
                      <td style={{ padding: '9px 14px' }}>
                        <form action={deleteCollection.bind(null, r.id)}>
                          <button type="submit" style={{ fontSize: 11, background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '3px 9px', cursor: 'pointer', fontWeight: 600 }}>Delete</button>
                        </form>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: add form */}
        <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>Record Collection</div>
          <form action={createCollection} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="masjid_id" value={masjidId} />
            <Field label="Type *">
              <select name="type" required style={inp} defaultValue={typeFilter !== 'all' ? typeFilter : 'jumma'}>
                {TYPES.map(t => <option key={t.value} value={t.value}>{t.icon} {t.label}</option>)}
              </select>
            </Field>
            <Field label="Date *"><input name="collected_date" type="date" required style={inp} defaultValue={today} /></Field>
            <Field label="Amount (LKR) *"><input name="amount" type="number" min={0} step="any" required style={inp} /></Field>
            <Field label="Post to Fund">
              <select name="fund_id" style={inp}>
                <option value="">— don't post —</option>
                {masjidFunds.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="Title / Purpose"><input name="title" style={inp} placeholder="e.g. Friday box collection" /></Field>
            <Field label="Donor Name"><input name="donor_name" style={inp} placeholder="optional" /></Field>
            <Field label="Donor Phone"><input name="donor_phone" type="tel" style={inp} /></Field>
            <Field label="Reference No"><input name="reference_no" style={inp} /></Field>
            <Field label="Notes"><textarea name="notes" rows={2} style={{ ...inp, resize: 'vertical' }} /></Field>
            {masjidFunds.length === 0 && (
              <div style={{ fontSize: 11, color: 'var(--color-warning)' }}>No funds yet — create funds in the Funds page to post collections into a balance.</div>
            )}
            <button type="submit" style={submitBtn}>Save Collection</button>
          </form>
        </div>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={{ fontSize: 12, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</label>
      {children}
    </div>
  )
}
const chip = (active: boolean): React.CSSProperties => ({ padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, background: active ? 'var(--color-deep-teal)' : 'white', color: active ? 'white' : 'var(--color-text-primary)', border: '1px solid var(--color-neutral-light)', textDecoration: 'none' })
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 12px', fontSize: 13, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '10px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
