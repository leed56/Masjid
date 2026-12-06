import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { formatLKR, formatDate } from '@masjidhub/utils'
import { createRamadanProgram, updateRamadanProgram, addSponsor, deleteSponsor, addSpecialProgram, deleteSpecialProgram } from './actions'

const CATEGORIES = [
  { value: 'ifthar',       label: 'Ifthar',        icon: '🍽️' },
  { value: 'kanji',        label: 'Kanji / Poringe', icon: '🥣' },
  { value: 'hisbul_quran', label: 'Hisbul Quran',  icon: '📖' },
  { value: 'laylatul_qadr',label: '27th Night',    icon: '🌙' },
  { value: 'other',        label: 'Other',         icon: '🤲' },
]
const CAT_MAP = Object.fromEntries(CATEGORIES.map(c => [c.value, c]))

const SP_TYPES = [
  { value: 'laylatul_qadr', label: '27th Night (Laylatul Qadr)' },
  { value: 'eid_fitr',      label: 'Eid al-Fitr' },
  { value: 'eid_adha',      label: 'Eid al-Adha' },
  { value: 'other',         label: 'Other' },
]
const SP_TYPE_MAP = Object.fromEntries(SP_TYPES.map(t => [t.value, t.label]))

export default async function RamadanPage({
  searchParams,
}: { searchParams: { masjid_id?: string; program_id?: string; cat?: string } }) {
  const supabase = await createClient()
  const [{ data: masjids }, activeMid, { t }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const masjidId = searchParams.masjid_id ?? activeMid ?? masjids?.[0]?.id ?? ''
  const catFilter = searchParams.cat ?? 'all'

  const { data: programs } = await supabase
    .from('ramadan_programs').select('*').eq('masjid_id', masjidId).order('gregorian_year', { ascending: false })

  const selectedProgram = searchParams.program_id
    ? programs?.find(p => p.id === searchParams.program_id)
    : programs?.[0]

  const { data: sponsors } = selectedProgram
    ? await supabase.from('ramadan_ifthar_sponsors').select('*').eq('program_id', selectedProgram.id).order('date', { ascending: true })
    : { data: [] }

  const { data: specials } = await supabase
    .from('ramadan_special_programs').select('*').eq('masjid_id', masjidId).order('event_date', { ascending: true })

  const allSponsors = sponsors ?? []
  const shown = catFilter === 'all' ? allSponsors : allSponsors.filter(s => s.category === catFilter)
  const moneyTotal = allSponsors.filter(s => s.contribution_type === 'money').reduce((s, r) => s + (r.amount ?? 0), 0)
  const inKindCount = allSponsors.filter(s => s.contribution_type === 'in_kind').length
  const currentYear = new Date().getFullYear()
  const today = new Date().toISOString().split('T')[0]
  const maxGreg = Math.max(0, ...(programs ?? []).map(p => p.gregorian_year ?? 0))
  const nextGregYear  = maxGreg > 0 ? maxGreg + 1 : currentYear
  const maxHijri = Math.max(0, ...(programs ?? []).map(p => p.hijri_year ?? 0))
  const nextHijriYear = maxHijri > 0 ? maxHijri + 1 : 1447

  return (
    <div>
      <div className="prm-head" style={{ marginBottom: 16 }}>
        <div>
          <div className="prm-eyebrow">{t('nav_ramadan')}</div>
          <h1 className="prm-title">{t('nav_ramadan')}</h1>
        </div>
      </div>

      {/* Prominent year switcher */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'stretch', marginBottom: 22 }}>
        {(programs ?? []).map(p => {
          const active = selectedProgram?.id === p.id
          return (
            <a key={p.id} href={`/ramadan?masjid_id=${masjidId}&program_id=${p.id}`} style={yearBtn(active)}>
              <span style={{ fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{p.gregorian_year}</span>
              <span style={{ fontSize: 11, opacity: 0.75, marginTop: 2 }}>{p.hijri_year}H</span>
            </a>
          )
        })}
        <details style={{ position: 'relative' }}>
          <summary style={{ ...yearBtn(false), listStyle: 'none', cursor: 'pointer', borderStyle: 'dashed', color: 'var(--color-primary-green)' }}>
            <span style={{ fontSize: 22, fontWeight: 800, lineHeight: 1 }}>+</span>
            <span style={{ fontSize: 11, marginTop: 2 }}>New Year</span>
          </summary>
          <div style={{ position: 'absolute', zIndex: 20, marginTop: 8, background: 'white', border: '1px solid var(--color-neutral-light)', borderRadius: 12, padding: 16, boxShadow: '0 6px 20px rgba(0,0,0,0.14)', width: 220 }}>
            <form action={createRamadanProgram} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input type="hidden" name="masjid_id" value={masjidId} />
              <Field label="Gregorian Year *"><input name="gregorian_year" type="number" required style={inp} defaultValue={nextGregYear} /></Field>
              <Field label="Hijri Year *"><input name="hijri_year" type="number" required style={inp} defaultValue={nextHijriYear} /></Field>
              <button type="submit" style={submitBtn}>Create Year</button>
            </form>
          </div>
        </details>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 820 }}>
          {selectedProgram ? (
            <>
              <Card title={`${selectedProgram.gregorian_year} Program Details`}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px,1fr))', gap: 12 }}>
                  <Info label="Iftar Time"     value={selectedProgram.iftar_time ?? '—'} />
                  <Info label="Sehri Time"     value={selectedProgram.sehri_time ?? '—'} />
                  <Info label="Tarawih Time"   value={selectedProgram.tarawih_time ?? '—'} />
                  <Info label="Imam"           value={selectedProgram.imam_name ?? '—'} />
                  <Info label="Hafiz"          value={selectedProgram.hafiz_name ?? '—'} />
                  <Info label="Daily Budget"   value={selectedProgram.daily_ifthar_budget ? formatLKR(selectedProgram.daily_ifthar_budget) : '—'} />
                </div>
                <details style={{ marginTop: 14 }}>
                  <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--color-primary-green)' }}>✎ Edit times &amp; imam</summary>
                  <form action={updateRamadanProgram.bind(null, selectedProgram.id)} style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div style={grid2}>
                      <Field label="Iftar Time"><input name="iftar_time" type="time" style={inp} defaultValue={selectedProgram.iftar_time ?? ''} /></Field>
                      <Field label="Sehri Time"><input name="sehri_time" type="time" style={inp} defaultValue={selectedProgram.sehri_time ?? ''} /></Field>
                      <Field label="Tarawih Time"><input name="tarawih_time" type="time" style={inp} defaultValue={selectedProgram.tarawih_time ?? ''} /></Field>
                      <Field label="Imam"><input name="imam_name" style={inp} defaultValue={selectedProgram.imam_name ?? ''} /></Field>
                      <Field label="Hafiz"><input name="hafiz_name" style={inp} defaultValue={selectedProgram.hafiz_name ?? ''} /></Field>
                      <Field label="Daily Budget (LKR)"><input name="daily_ifthar_budget" type="number" min={0} style={inp} defaultValue={selectedProgram.daily_ifthar_budget ?? ''} /></Field>
                    </div>
                    <Field label="Notes"><input name="notes" style={inp} defaultValue={selectedProgram.notes ?? ''} /></Field>
                    <button type="submit" style={submitBtn}>Save Details</button>
                  </form>
                </details>
              </Card>

              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                <Stat label="Total Sponsors" value={String(allSponsors.length)} color="var(--color-deep-teal)" />
                <Stat label="Money Raised"   value={formatLKR(moneyTotal)}       color="var(--color-primary-green)" />
                <Stat label="In-Kind Pledges" value={String(inKindCount)}        color="var(--color-gold)" />
              </div>

              {/* Category tabs */}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a href={`/ramadan?masjid_id=${masjidId}&program_id=${selectedProgram.id}`} style={chip(catFilter === 'all')}>All</a>
                {CATEGORIES.map(c => (
                  <a key={c.value} href={`/ramadan?masjid_id=${masjidId}&program_id=${selectedProgram.id}&cat=${c.value}`} style={chip(catFilter === c.value)}>{c.icon} {c.label}</a>
                ))}
              </div>

              <Card title="Sponsors / Well-wishers">
                <div className="table-wrap">
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                    <thead>
                      <tr style={{ background: 'var(--color-neutral-light)' }}>
                        {['Date', 'Category', 'Sponsor', 'Contribution', 'Status', ''].map(h => (
                          <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {shown.length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24, color: 'var(--color-text-secondary)' }}>No entries yet.</td></tr>}
                      {shown.map(s => {
                        const c = CAT_MAP[s.category] ?? CAT_MAP.other
                        return (
                          <tr key={s.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                            <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{formatDate(s.date)}</td>
                            <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{c?.icon ?? '🌙'} {c?.label ?? s.category}</td>
                            <td style={{ padding: '8px 12px', fontWeight: 500 }}>{s.sponsor_name}{s.phone && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{s.phone}</div>}</td>
                            <td style={{ padding: '8px 12px' }}>
                              {s.contribution_type === 'in_kind'
                                ? <span>🎁 {s.item_description ?? 'Goods'}{s.quantity ? ` (${s.quantity})` : ''}</span>
                                : (s.amount ? formatLKR(s.amount) : '—')}
                            </td>
                            <td style={{ padding: '8px 12px' }}>
                              {s.is_confirmed
                                ? <span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>CONFIRMED</span>
                                : <span style={{ background: '#fef3c7', color: '#d97706', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>PENDING</span>}
                            </td>
                            <td style={{ padding: '8px 12px' }}>
                              <form action={deleteSponsor.bind(null, s.id)}>
                                <button type="submit" style={delBtn}>✕</button>
                              </form>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </Card>

              <Card title="Add Sponsor / Well-wisher">
                <form action={addSponsor} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <input type="hidden" name="masjid_id" value={masjidId} />
                  <input type="hidden" name="program_id" value={selectedProgram.id} />
                  <div style={grid2}>
                    <Field label="Category *">
                      <select name="category" required style={inp} defaultValue={catFilter !== 'all' ? catFilter : 'ifthar'}>
                        {CATEGORIES.map(c => <option key={c.value} value={c.value}>{c.icon} {c.label}</option>)}
                      </select>
                    </Field>
                    <Field label="Contribution *">
                      <select name="contribution_type" required style={inp} defaultValue="money">
                        <option value="money">Money (LKR)</option>
                        <option value="in_kind">In-Kind (goods)</option>
                      </select>
                    </Field>
                    <Field label="Sponsor Name *"><input name="sponsor_name" required style={inp} /></Field>
                    <Field label="Phone"><input name="phone" type="tel" style={inp} /></Field>
                    <Field label="Date *"><input name="date" type="date" required style={inp} defaultValue={today} /></Field>
                    <Field label="Amount (if money)"><input name="amount" type="number" min={0} step="any" style={inp} /></Field>
                    <Field label="Item (if in-kind)"><input name="item_description" style={inp} placeholder="e.g. Meat, Rice, Tea" /></Field>
                    <Field label="Quantity (if in-kind)"><input name="quantity" style={inp} placeholder="e.g. 5 kg / 50 cups" /></Field>
                  </div>
                  <Field label="Notes"><input name="notes" style={inp} /></Field>
                  <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
                    <input name="is_confirmed" type="checkbox" value="true" defaultChecked /> Confirmed
                  </label>
                  <button type="submit" style={submitBtn}>Add Sponsor</button>
                </form>
              </Card>

            </>
          ) : (
            <div style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)', background: 'white', borderRadius: 12 }}>
              No Ramadan program set up yet. Create one on the right to track Ifthar / Kanji / Hisbul Quran sponsors.
              <div style={{ fontSize: 13, marginTop: 6 }}>Eid &amp; 27th-night programs can be added below without a Ramadan program.</div>
            </div>
          )}

          {/* Special programs: 27th night + Eid — always available (date-based events) */}
          <Card title="Special Programs &amp; Eid">
            <div className="table-wrap" style={{ marginBottom: 14 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ background: 'var(--color-neutral-light)' }}>
                    {['Type', 'Date', 'Time', 'Moulavi / Imam', 'Location', ''].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(specials ?? []).length === 0 && <tr><td colSpan={6} style={{ textAlign: 'center', padding: 20, color: 'var(--color-text-secondary)' }}>No special programs yet.</td></tr>}
                  {(specials ?? []).map(sp => (
                    <tr key={sp.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                      <td style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>{SP_TYPE_MAP[sp.type] ?? sp.type}{sp.title ? <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 400 }}>{sp.title}</div> : null}</td>
                      <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{sp.event_date ? formatDate(sp.event_date) : '—'}</td>
                      <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{sp.start_time ?? '—'}</td>
                      <td style={{ padding: '8px 12px' }}>{sp.khateeb_name || sp.imam_name || '—'}</td>
                      <td style={{ padding: '8px 12px' }}>{sp.location ?? '—'}</td>
                      <td style={{ padding: '8px 12px' }}>
                        <form action={deleteSpecialProgram.bind(null, sp.id)}><button type="submit" style={delBtn}>✕</button></form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form action={addSpecialProgram} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input type="hidden" name="masjid_id" value={masjidId} />
              <input type="hidden" name="program_id" value={selectedProgram?.id ?? ''} />
              <input type="hidden" name="gregorian_year" value={selectedProgram?.gregorian_year ?? currentYear} />
              <div style={grid2}>
                <Field label="Type *">
                  <select name="type" required style={inp}>
                    {SP_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </Field>
                <Field label="Title"><input name="title" style={inp} placeholder="e.g. Laylatul Qadr program" /></Field>
                <Field label="Date *"><input name="event_date" type="date" required style={inp} /></Field>
                <Field label="Start Time"><input name="start_time" type="time" style={inp} /></Field>
                <Field label="Moulavi (Eid sermon)"><input name="khateeb_name" style={inp} /></Field>
                <Field label="Imam"><input name="imam_name" style={inp} /></Field>
              </div>
              <Field label="Location / Venue"><input name="location" style={inp} placeholder="e.g. Main prayer hall / Eid ground" /></Field>
              <Field label="Notes"><input name="notes" style={inp} /></Field>
              <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
                <input name="notify" type="checkbox" value="true" defaultChecked /> 📢 Announce to members (notification)
              </label>
              <button type="submit" style={{ ...submitBtn, background: 'var(--color-deep-teal)' }}>Add Program</button>
            </form>
          </Card>
      </div>
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>{title}</div>
      {children}
    </div>
  )
}
function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ flex: 1, minWidth: 120, background: 'white', borderRadius: 12, padding: '14px 18px', borderTop: `3px solid ${color}`, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color, marginTop: 2 }}>{value}</div>
    </div>
  )
}
function Info({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 14, marginTop: 2 }}>{value}</div>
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
const chip = (active: boolean): React.CSSProperties => ({ padding: '5px 12px', borderRadius: 999, fontSize: 12, fontWeight: 600, textDecoration: 'none', background: active ? 'var(--color-deep-teal)' : 'white', color: active ? 'white' : 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)' })
const yearBtn = (active: boolean): React.CSSProperties => ({ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minWidth: 76, padding: '10px 16px', borderRadius: 12, textDecoration: 'none', background: active ? 'var(--color-primary-green)' : 'white', color: active ? 'white' : 'var(--color-text-primary)', border: active ? '1px solid var(--color-primary-green)' : '1px solid var(--color-neutral-light)', boxShadow: active ? '0 2px 8px rgba(26,122,74,0.25)' : '0 1px 3px rgba(0,0,0,0.05)' })
const grid2: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 12px', fontSize: 13, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '10px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
const delBtn: React.CSSProperties = { background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '3px 8px', fontSize: 12, cursor: 'pointer', fontWeight: 700 }
