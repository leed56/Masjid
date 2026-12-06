import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { formatLKR, formatDate } from '@masjidhub/utils'
import { createJummaProgram, markFeePaid } from './actions'

export default async function JummaPage({
  searchParams,
}: { searchParams: { masjid_id?: string } }) {
  const supabase = await createClient()
  const [{ data: masjids }, activeMid, { t, l }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const { data: funds }   = await supabase.from('funds').select('id, name, masjid_id').eq('status', 'active')
  const masjidId = searchParams.masjid_id ?? activeMid ?? masjids?.[0]?.id ?? ''

  const { data: programs } = await supabase
    .from('jumma_programs')
    .select('*')
    .eq('masjid_id', masjidId)
    .order('jumma_date', { ascending: false })
    .limit(52)

  const unpaidTotal = (programs ?? []).filter(p => !p.fee_paid).reduce((s, p) => s + (p.fee_amount ?? 0), 0)
  const paidTotal   = (programs ?? []).filter(p =>  p.fee_paid).reduce((s, p) => s + (p.fee_amount ?? 0), 0)

  // Next Friday (for the add-form default)
  const today  = new Date()
  const day    = today.getDay()
  const diff   = (5 - day + 7) % 7 || 7
  const nextFri = new Date(today)
  nextFri.setDate(today.getDate() + diff)
  const nextFriStr = nextFri.toISOString().split('T')[0]

  // This Friday (includes today if it's Friday) + the following Friday — for the khateeb panel
  const thisFri = new Date(today)
  thisFri.setDate(today.getDate() + ((5 - day + 7) % 7))
  const thisFriStr = thisFri.toISOString().split('T')[0]
  const followFri = new Date(thisFri)
  followFri.setDate(thisFri.getDate() + 7)
  const followFriStr = followFri.toISOString().split('T')[0]
  const progByDate = (d: string) => (programs ?? []).find(p => p.jumma_date === d)

  return (
    <div>
      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('dash_eyebrow_updates')}</div>
          <h1 className="prm-title">{t('nav_jumma')}</h1>
        </div>
      </div>

      {/* Upcoming Jumma khateeb — this week & next week */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <KhateebCard label={l('This Friday', 'இந்த வெள்ளி', 'මෙම සිකුරාදා')} dateStr={thisFriStr ?? ''} program={progByDate(thisFriStr ?? '')} />
        <KhateebCard label={l('Next Friday', 'அடுத்த வெள்ளி', 'ඊළඟ සිකුරාදා')} dateStr={followFriStr ?? ''} program={progByDate(followFriStr ?? '')} />
      </div>

      <div className="form-split">
        {/* Left: list */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {/* Stats */}
          <div style={{ display: 'flex', gap: 12 }}>
            <Stat label={l('Total Programs', 'மொத்த நிகழ்ச்சிகள்', 'මුළු වැඩසටහන්')} value={String((programs ?? []).length)} color="var(--color-deep-teal)" />
            <Stat label={l('Fees Paid', 'செலுத்திய கட்டணம்', 'ගෙවූ ගාස්තු')} value={formatLKR(paidTotal)} color="var(--color-primary-green)" />
            <Stat label={l('Fees Pending', 'நிலுவை கட்டணம்', 'ගෙවීමට ඇති ගාස්තු')} value={formatLKR(unpaidTotal)} color="var(--color-warning)" />
          </div>

          {/* Programs table */}
          <div className="table-wrap" style={{ background: 'white', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--color-neutral-light)' }}>
                  {[l('Date', 'திகதி', 'දිනය'), l('Moulavi', 'மௌலவி', 'මෞලවි'), l('Topic', 'தலைப்பு', 'මාතෘකාව'), l('Fee', 'கட்டணம்', 'ගාස්තුව'), t('mem_status'), ''].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '9px 14px', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(programs ?? []).length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>{l('No programs yet.', 'நிகழ்ச்சிகள் எதுவும் இல்லை.', 'තවම වැඩසටහන් නොමැත.')}</td></tr>
                )}
                {(programs ?? []).map(p => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{formatDate(p.jumma_date)}</td>
                    <td style={{ padding: '9px 14px', fontWeight: 500 }}>
                      {p.moulavi_name}
                      {p.moulavi_phone && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{p.moulavi_phone}</div>}
                    </td>
                    <td style={{ padding: '9px 14px', color: 'var(--color-text-secondary)', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.topic ?? '—'}</td>
                    <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{p.fee_amount ? formatLKR(p.fee_amount) : '—'}</td>
                    <td style={{ padding: '9px 14px' }}>
                      {p.fee_paid
                        ? <span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>PAID</span>
                        : <span style={{ background: '#fef3c7', color: '#d97706', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>UNPAID</span>
                      }
                    </td>
                    <td style={{ padding: '9px 14px' }}>
                      {!p.fee_paid && p.fee_amount > 0 && (
                        <form action={markFeePaid.bind(null, p.id, masjidId, p.fund_id, p.fee_amount)}>
                          <button type="submit" style={{ fontSize: 12, background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 6, padding: '3px 10px', cursor: 'pointer' }}>Mark Paid</button>
                        </form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: add form */}
        <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>Add Jumma Program</div>
          <form action={createJummaProgram} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="masjid_id" value={masjidId} />
            <Field label="Jumma Date *"><input name="jumma_date" type="date" required style={inp} defaultValue={nextFriStr} /></Field>
            <Field label="Moulavi Name *"><input name="moulavi_name" required style={inp} /></Field>
            <Field label="Phone"><input name="moulavi_phone" type="tel" style={inp} /></Field>
            <Field label="Topic / Khutba Title"><input name="topic" style={inp} /></Field>
            <Field label="Honorarium (LKR)"><input name="fee_amount" type="number" min={0} step="any" style={inp} defaultValue={0} /></Field>
            <Field label="Deduct From Fund">
              <select name="fund_id" style={inp}>
                <option value="">— none —</option>
                {(funds ?? []).filter(f => f.masjid_id === masjidId).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label="Transport Arranged"><input name="transport" style={inp} placeholder="e.g. Own vehicle / Club pickup" /></Field>
            <Field label="Notes"><textarea name="notes" rows={2} style={{ ...inp, resize: 'vertical' }} /></Field>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
              <input name="fee_paid" type="checkbox" value="true" />
              Fee paid at time of entry
            </label>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 14 }}>
              <input name="notify" type="checkbox" value="true" defaultChecked />
              📢 Announce moulavi &amp; topic to members
            </label>
            <button type="submit" style={submitBtn}>Save Program</button>
          </form>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{ flex: 1, background: 'white', borderRadius: 12, padding: '14px 18px', borderTop: `3px solid ${color}`, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 800, color, marginTop: 2 }}>{value}</div>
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
function KhateebCard({ label, dateStr, program }: { label: string; dateStr: string; program?: any }) {
  const assigned = !!program?.moulavi_name
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 18, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', borderLeft: `4px solid ${assigned ? 'var(--color-primary-green)' : 'var(--color-warning)'}` }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-deep-teal)' }}>🕌 {label}</span>
        <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{formatDate(dateStr)}</span>
      </div>
      {assigned ? (
        <>
          <div style={{ fontSize: 18, fontWeight: 800 }}>{program.moulavi_name}</div>
          {program.moulavi_phone && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{program.moulavi_phone}</div>}
          {program.topic && <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>📋 {program.topic}</div>}
        </>
      ) : (
        <div style={{ fontSize: 14, color: 'var(--color-warning)', fontWeight: 600 }}>Not assigned yet</div>
      )}
    </div>
  )
}
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 12px', fontSize: 13, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-deep-teal)', color: 'white', border: 'none', borderRadius: 8, padding: '10px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
