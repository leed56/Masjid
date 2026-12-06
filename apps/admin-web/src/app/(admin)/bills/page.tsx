import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { formatLKR, formatDate } from '@masjidhub/utils'
import { createBill, markBillPaid, deleteBill } from './actions'

const UTILITIES: { value: string; label: string; icon: string }[] = [
  { value: 'electricity', label: 'Electricity', icon: '⚡' },
  { value: 'water',       label: 'Water',       icon: '💧' },
  { value: 'telephone',   label: 'Telephone',   icon: '☎️' },
  { value: 'internet',    label: 'Internet',    icon: '🌐' },
  { value: 'gas',         label: 'Gas',         icon: '🔥' },
  { value: 'other',       label: 'Other',       icon: '🧾' },
]
const UTIL_MAP = Object.fromEntries(UTILITIES.map(u => [u.value, u]))

export default async function BillsPage({
  searchParams,
}: { searchParams: { masjid_id?: string; filter?: string } }) {
  const supabase = await createClient()
  const [{ data: masjids }, activeMid, { t, l }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const utilities = [
    { value: 'electricity', label: l('Electricity', 'மின்சாரம்', 'විදුලිය'), icon: '⚡' },
    { value: 'water',       label: l('Water', 'தண்ணீர்', 'ජලය'), icon: '💧' },
    { value: 'telephone',   label: l('Telephone', 'தொலைபேசி', 'දුරකථන'), icon: '☎️' },
    { value: 'internet',    label: l('Internet', 'இணையம்', 'අන්තර්ජාලය'), icon: '🌐' },
    { value: 'gas',         label: l('Gas', 'எரிவாயு', 'ගෑස්'), icon: '🔥' },
    { value: 'other',       label: l('Other', 'மற்றவை', 'වෙනත්'), icon: '🧾' },
  ]
  const utilMap = Object.fromEntries(utilities.map(u => [u.value, u]))
  const filterLabels: Record<string, string> = {
    unpaid: l('Unpaid', 'செலுத்தப்படாத', 'නොගෙවූ'),
    paid:   l('Paid', 'செலுத்தப்பட்ட', 'ගෙවූ'),
    all:    l('All', 'அனைத்தும்', 'සියල්ල'),
  }
  const masjidId = searchParams.masjid_id ?? activeMid ?? masjids?.[0]?.id ?? ''
  const filter = searchParams.filter ?? 'unpaid'

  const { data: funds } = await supabase.from('funds').select('id, name, masjid_id').eq('status', 'active')

  let query = supabase.from('bills').select('*').eq('masjid_id', masjidId).order('due_date', { ascending: true }).limit(200)
  if (filter === 'unpaid') query = query.eq('paid', false)
  else if (filter === 'paid') query = query.eq('paid', true)
  const { data: bills } = await query

  const { data: allBills } = await supabase.from('bills').select('amount, paid, due_date').eq('masjid_id', masjidId)
  const todayStr = new Date().toISOString().split('T')[0] ?? ''
  const unpaidTotal = (allBills ?? []).filter(b => !b.paid).reduce((s, b) => s + Number(b.amount), 0)
  const overdueCount = (allBills ?? []).filter(b => !b.paid && b.due_date && b.due_date < todayStr).length

  const today = todayStr
  const fiveDaysAhead = new Date(Date.now() + 5 * 864e5).toISOString().split('T')[0] ?? ''
  const masjidFunds = (funds ?? []).filter(f => f.masjid_id === masjidId)

  return (
    <div>
      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('dash_eyebrow_outflow')}</div>
          <h1 className="prm-title">{t('nav_bills')}</h1>
        </div>
      </div>

      <div className="grid-3" style={{ marginBottom: 24 }}>
        <Stat label={t('dash_unpaid_bills')} value={formatLKR(unpaidTotal)} color="var(--color-danger)" />
        <Stat label={t('dash_overdue')}      value={String(overdueCount)}   color="var(--color-warning)" />
        <Stat label={t('nav_bills')}         value={String((allBills ?? []).length)} color="var(--color-deep-teal)" />
      </div>

      <div className="form-split">
        <div>
          {/* Filter chips */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            {['unpaid', 'paid', 'all'].map(f => (
              <a key={f} href={`/bills?masjid_id=${masjidId}&filter=${f}`} style={chip(filter === f)}>{filterLabels[f] ?? f}</a>
            ))}
          </div>

          <div className="dash-card table-wrap" style={{ padding: 0 }}>
            <table className="prm-table" style={{ fontSize: 13 }}>
              <thead>
                <tr>
                  {[
                    l('Due', 'காலக்கெடு', 'ගෙවිය යුතු දිනය'),
                    l('Utility', 'பயன்பாடு', 'සේවාව'),
                    l('Provider / Period', 'சேவை வழங்குநர் / காலம்', 'සැපයුම්කරු / කාලය'),
                    l('Amount', 'தொகை', 'මුදල'),
                    t('mem_status'),
                    '',
                  ].map(h => (
                    <th key={h} className="prm-th">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(bills ?? []).length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>{l('No bills here.', 'பில்கள் எதுவும் இல்லை.', 'බිල්පත් කිසිවක් නොමැත.')}</td></tr>
                )}
                {(bills ?? []).map(b => {
                  const u = utilMap[b.utility_type]
                  const overdue = !b.paid && b.due_date && b.due_date < today
                  const dueSoon = !b.paid && b.due_date && !overdue && b.due_date <= fiveDaysAhead
                  return (
                    <tr key={b.id} style={{ borderBottom: '1px solid var(--color-neutral-light)', background: overdue ? '#fef2f2' : dueSoon ? '#fffbeb' : undefined }}>
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap', color: overdue ? 'var(--color-danger)' : undefined, fontWeight: overdue ? 700 : 400 }}>
                        {b.due_date ? formatDate(b.due_date) : '—'}
                        {overdue && <div style={{ fontSize: 10, color: 'var(--color-danger)', fontWeight: 700 }}>{l('OVERDUE', 'தாமதம்', 'කල් ඉකුත්')}</div>}
                      </td>
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>{u?.icon} {u?.label ?? b.utility_type}</td>
                      <td style={{ padding: '9px 14px' }}>{b.provider || '—'}{b.billing_period && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{b.billing_period}{b.account_no ? ` · ${b.account_no}` : ''}</div>}</td>
                      <td style={{ padding: '9px 14px', fontWeight: 700, whiteSpace: 'nowrap' }}>{formatLKR(b.amount)}</td>
                      <td style={{ padding: '9px 14px' }}>
                        {b.paid
                          ? <span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{filterLabels.paid}</span>
                          : <span style={{ background: '#fef3c7', color: '#d97706', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{filterLabels.unpaid}</span>}
                      </td>
                      <td style={{ padding: '9px 14px' }}>
                        <div style={{ display: 'flex', gap: 6 }}>
                          {!b.paid && (
                            <form action={markBillPaid.bind(null, b.id)}>
                              <button type="submit" style={{ fontSize: 11, background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 6, padding: '3px 9px', cursor: 'pointer', fontWeight: 600 }}>{l('Mark Paid', 'செலுத்தப்பட்டது', 'ගෙවූ බවට')}</button>
                            </form>
                          )}
                          <form action={deleteBill.bind(null, b.id)}>
                            <button type="submit" style={{ fontSize: 11, background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '3px 9px', cursor: 'pointer', fontWeight: 600 }}>{t('btn_delete')}</button>
                          </form>
                        </div>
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
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>{l('Add Bill', 'பில் சேர்', 'බිල්පතක් එක් කරන්න')}</div>
          <form action={createBill} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="masjid_id" value={masjidId} />
            <Field label={`${l('Utility', 'பயன்பாடு', 'සේවාව')} *`}>
              <select name="utility_type" required style={inp}>
                {utilities.map(u => <option key={u.value} value={u.value}>{u.icon} {u.label}</option>)}
              </select>
            </Field>
            <Field label={`${l('Amount (LKR)', 'தொகை (LKR)', 'මුදල (LKR)')} *`}><input name="amount" type="number" min={0} step="any" required style={inp} /></Field>
            <Field label={l('Due Date', 'காலக்கெடு திகதி', 'ගෙවිය යුතු දිනය')}><input name="due_date" type="date" style={inp} /></Field>
            <Field label={l('Provider', 'சேவை வழங்குநர்', 'සැපයුම්කරු')}><input name="provider" style={inp} placeholder="CEB / Water Board / SLT" /></Field>
            <Field label={l('Account No', 'கணக்கு எண்', 'ගිණුම් අංකය')}><input name="account_no" style={inp} /></Field>
            <Field label={l('Billing Period', 'பில் காலம்', 'බිල් කාලසීමාව')}><input name="billing_period" style={inp} placeholder="Jun 2026" /></Field>
            <Field label={l('Pay From Fund', 'செலுத்தும் நிதி', 'ගෙවන අරමුදල')}>
              <select name="fund_id" style={inp}>
                <option value="">— {l('choose at payment', 'செலுத்தும்போது தேர்ந்தெடு', 'ගෙවන විට තෝරන්න')} —</option>
                {masjidFunds.map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label={l('Notes', 'குறிப்புகள்', 'සටහන්')}><textarea name="notes" rows={2} style={{ ...inp, resize: 'vertical' }} /></Field>
            <button type="submit" style={submitBtn}>{t('btn_save')}</button>
          </form>
          <div style={{ marginTop: 12, padding: 10, background: '#f0fdf4', borderRadius: 8, fontSize: 11, color: '#166534' }}>
            💡 {l(
              '"Mark Paid" records an expense in the matching category and deducts the selected fund automatically.',
              '"செலுத்தப்பட்டது" என்பதைக் கிளிக் செய்தால் செலவு தானாகப் பதிவு செய்யப்பட்டு நிதியிலிருந்து கழிக்கப்படும்.',
              '"ගෙවූ බවට" සටහන් කළ විට වියදම ස්වයංක්‍රීයව සටහන් වී තෝරාගත් අරමුදලෙන් අඩු වේ.'
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="dash-kpi" style={{ borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: 22, fontWeight: 800, color, letterSpacing: '-0.3px' }}>{value}</div>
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
const chip = (active: boolean): React.CSSProperties => ({ padding: '6px 14px', borderRadius: 8, fontSize: 13, fontWeight: 600, background: active ? 'var(--color-deep-teal)' : 'white', color: active ? 'white' : 'var(--color-text-primary)', border: '1px solid var(--color-neutral-light)', textDecoration: 'none' })
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 12px', fontSize: 13, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '10px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
