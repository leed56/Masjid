import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { formatLKR, formatDate } from '@masjidhub/utils'
import { createInKindDonation, deleteInKindDonation } from './actions'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'

const CATEGORIES: { value: string; label: string; icon: string }[] = [
  { value: 'vehicle',   label: 'Vehicle',        icon: '🚐' },
  { value: 'sound',     label: 'Sound System',   icon: '🔊' },
  { value: 'generator', label: 'Generator',      icon: '⚡' },
  { value: 'lighting',  label: 'Lighting',       icon: '💡' },
  { value: 'fan',       label: 'Fan / AC',       icon: '🌀' },
  { value: 'carpet',    label: 'Carpet',         icon: '🧶' },
  { value: 'furniture', label: 'Furniture',      icon: '🪑' },
  { value: 'other',     label: 'Other',          icon: '🎁' },
]
const CAT_MAP = Object.fromEntries(CATEGORIES.map(c => [c.value, c]))

const STATUS_BADGE: Record<string, { bg: string; text: string; label: string }> = {
  in_use:   { bg: '#dcfce7', text: '#166534', label: 'In Use' },
  stored:   { bg: '#fef3c7', text: '#92400e', label: 'Stored' },
  disposed: { bg: '#fee2e2', text: '#991b1b', label: 'Disposed' },
}

export default async function InKindPage({
  searchParams,
}: { searchParams: { masjid_id?: string } }) {
  const supabase = await createClient()
  const [{ data: masjids }, activeMid, { t, l }] = await Promise.all([getMyMasjids('id, name'), getActiveMasjidId(), getServerT()])
  const masjidId = searchParams.masjid_id ?? activeMid ?? masjids?.[0]?.id ?? ''

  const { data: items } = await supabase
    .from('in_kind_donations')
    .select('*')
    .eq('masjid_id', masjidId)
    .order('received_date', { ascending: false })
    .limit(200)

  const totalValue = (items ?? []).reduce((s, i) => s + Number(i.estimated_value) * Number(i.quantity ?? 1), 0)
  const inUseCount  = (items ?? []).filter(i => i.status === 'in_use').length
  const today = new Date().toISOString().split('T')[0]

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 20 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>{t('nav_in_kind')}</h1>
        <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--color-gold)' }}>
          {t('dash_estimated_value')}: {formatLKR(totalValue)}
        </div>
      </div>

      {(masjids ?? []).length > 1 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {(masjids ?? []).map(m => (
            <a key={m.id} href={`/donations/in-kind?masjid_id=${m.id}`}
              style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 500, textDecoration: 'none', background: masjidId === m.id ? 'var(--color-deep-teal)' : 'white', color: masjidId === m.id ? 'white' : 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)' }}>
              {m.name}
            </a>
          ))}
        </div>
      )}

      <div className="grid-3" style={{ marginBottom: 24 }}>
        <Stat label={l('Total Items', 'மொத்த பொருட்கள்', 'මුළු අයිතම')} value={String((items ?? []).length)} color="var(--color-deep-teal)" />
        <Stat label={l('Currently In Use', 'பயன்பாட்டில் உள்ளவை', 'දැනට භාවිතයේ')} value={String(inUseCount)} color="var(--color-primary-green)" />
        <Stat label={l('Total Est. Value', 'மொத்த மதிப்பீடு', 'මුළු ඇස්තමේන්තු වටිනාකම')} value={formatLKR(totalValue)} color="var(--color-gold)" />
      </div>

      <div className="form-split">
        {/* Left: list */}
        <div className="table-wrap" style={{ background: 'white', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'var(--color-neutral-light)' }}>
                {[l('Received', 'பெறப்பட்ட திகதி', 'ලැබුණු දිනය'), l('Item', 'பொருள்', 'අයිතමය'), l('Donor', 'நன்கொடையாளர்', 'පරිත්‍යාගශීලී'), l('Qty', 'எண்ணிக்கை', 'ප්‍රමාණය'), l('Est. Value', 'மதிப்பீடு', 'වටිනාකම'), t('mem_status'), ''].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '9px 14px', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(items ?? []).length === 0 && (
                <tr><td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>{l('No in-kind donations recorded yet.', 'பொருள் நன்கொடைகள் எதுவும் பதிவு செய்யப்படவில்லை.', 'තවම ද්‍රව්‍ය පරිත්‍යාග සටහන් කර නොමැත.')}</td></tr>
              )}
              {(items ?? []).map(i => {
                const c = CAT_MAP[i.category]
                const s = STATUS_BADGE[i.status] ?? STATUS_BADGE.in_use
                return (
                  <tr key={i.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{formatDate(i.received_date)}</td>
                    <td style={{ padding: '9px 14px', fontWeight: 600 }}>{c?.icon} {i.item_name}
                      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{c?.label ?? i.category} · {i.condition}</div>
                    </td>
                    <td style={{ padding: '9px 14px' }}>{i.donor_name || '—'}{i.donor_phone && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{i.donor_phone}</div>}</td>
                    <td style={{ padding: '9px 14px' }}>{i.quantity}</td>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{formatLKR(i.estimated_value)}</td>
                    <td style={{ padding: '9px 14px' }}><span style={{ background: s?.bg ?? '#f3f4f6', color: s?.text ?? '#374151', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{s?.label ?? i.status}</span></td>
                    <td style={{ padding: '9px 14px' }}>
                      <form action={deleteInKindDonation.bind(null, i.id)}>
                        <button type="submit" style={{ fontSize: 11, background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '3px 9px', cursor: 'pointer', fontWeight: 600 }}>Delete</button>
                      </form>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {/* Right: add form */}
        <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>{l('Add Donated Item', 'நன்கொடை பொருளைச் சேர்', 'පරිත්‍යාග අයිතමයක් එක් කරන්න')}</div>
          <form action={createInKindDonation} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="masjid_id" value={masjidId} />
            <Field label="Item Name *"><input name="item_name" required style={inp} placeholder="e.g. 5kVA Generator" /></Field>
            <Field label="Category *">
              <select name="category" required style={inp}>
                {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.icon} {c.label}</option>)}
              </select>
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="Quantity"><input name="quantity" type="number" min={1} step={1} defaultValue={1} style={inp} /></Field>
              <Field label="Est. Value (LKR)"><input name="estimated_value" type="number" min={0} step="any" defaultValue={0} style={inp} /></Field>
            </div>
            <Field label="Received Date *"><input name="received_date" type="date" required style={inp} defaultValue={today} /></Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="Condition">
                <select name="condition" style={inp}>
                  <option value="new">New</option>
                  <option value="good">Good</option>
                  <option value="used">Used</option>
                </select>
              </Field>
              <Field label="Status">
                <select name="status" style={inp}>
                  <option value="in_use">In Use</option>
                  <option value="stored">Stored</option>
                  <option value="disposed">Disposed</option>
                </select>
              </Field>
            </div>
            <Field label="Donor Name"><input name="donor_name" style={inp} /></Field>
            <Field label="Donor Phone"><input name="donor_phone" type="tel" style={inp} /></Field>
            <Field label="Notes"><textarea name="notes" rows={2} style={{ ...inp, resize: 'vertical' }} /></Field>
            <button type="submit" style={submitBtn}>{t('btn_save')}</button>
          </form>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: '14px 18px', borderTop: `3px solid ${color}`, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontSize: 20, fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>{label}</div>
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
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 12px', fontSize: 13, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '10px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
