import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { createExpense } from '../actions'

const CATEGORIES = [
  ['head_moulavi_salary',      'Head Moulavi Salary'],
  ['muazzin_salary',           'Muazzin Salary'],
  ['assistant_moulavi_salary', 'Asst. Moulavi Salary'],
  ['madarsa_teacher_salary',   'Madarsa Teacher Salary'],
  ['cleaner_salary',           'Cleaner Salary'],
  ['security_salary',          'Security Salary'],
  ['electricity',              'Electricity'],
  ['water',                    'Water'],
  ['internet',                 'Internet'],
  ['sound_system',             'Sound System'],
  ['carpet',                   'Carpet'],
  ['ac_fan_repair',            'AC/Fan Repair'],
  ['building_maintenance',     'Building Maintenance'],
  ['wudu_toilet_maintenance',  'Wudu/Toilet Maintenance'],
  ['ramadan_iftar',            'Ramadan Iftar'],
  ['taraweeh_program',         'Taraweeh Program'],
  ['jumma_guest_payment',      'Jumma Guest Payment'],
  ['janaza_support',           'Janaza Support'],
  ['printing_stationery',      'Printing/Stationery'],
  ['bank_charges',             'Bank Charges'],
  ['development_construction', 'Development/Construction'],
  ['other',                    'Other'],
]

export default async function AddExpensePage() {
  const supabase = await createClient()
  const [{ t, l }, mid] = await Promise.all([getServerT(), getActiveMasjidId()])
  const [{ data: funds }, { data: allMasjids }] = await Promise.all([
    supabase.from('funds').select('id, name, type, masjid_id').eq('status', 'active').eq('masjid_id', mid),
    getMyMasjids('id, name'),
  ])
  const masjid = (allMasjids ?? []).find(m => m.id === mid)

  return (
    <div style={{ maxWidth: 1040 }}>
      <Link href="/expenses" style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>← {t('nav_expenses')}</Link>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 24px' }}>{l('Add Expense', 'செலவு சேர்', 'වියදමක් එක් කරන්න')}</h1>

      <form action={createExpense} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card title={l('Expense Details', 'செலவு விவரங்கள்', 'වියදම් විස්තර')}>
          <div style={grid2}>
            <Field label={`${l('Masjid', 'மஸ்ஜித்', 'මස්ජිදය')} *`}>
              <input type="hidden" name="masjid_id" value={mid} />
              <div style={{ ...inp, background: '#f7f7f3', color: 'var(--color-text-secondary)', fontWeight: 600 }}>{masjid?.name ?? '—'}</div>
            </Field>
            <Field label={`${l('Fund', 'நிதி', 'අරමුදල')} *`}>
              <select name="fund_id" required style={inp}>
                <option value="">{l('Select fund…', 'நிதியைத் தேர்ந்தெடு…', 'අරමුදල තෝරන්න…')}</option>
                {(funds ?? []).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
            <Field label={`${l('Category', 'வகை', 'කාණ්ඩය')} *`}>
              <select name="category" required style={inp}>
                {CATEGORIES.map(([v, lbl]) => <option key={v} value={v}>{lbl}</option>)}
              </select>
            </Field>
            <Field label={`${l('Amount (LKR)', 'தொகை (LKR)', 'මුදල (LKR)')} *`}>
              <input name="amount" type="number" min={1} step="any" required style={inp} />
            </Field>
            <Field label={`${l('Date', 'திகதி', 'දිනය')} *`}>
              <input name="expense_date" type="date" required style={inp} defaultValue={new Date().toISOString().split('T')[0]} />
            </Field>
            <Field label={l('Paid To', 'பெறுநர்', 'ගෙවූ අය')}>
              <input name="paid_to" style={inp} placeholder={l('Vendor / person name', 'விற்பனையாளர் / நபர் பெயர்', 'සැපයුම්කරු / පුද්ගල නම')} />
            </Field>
            <Field label={l('Payment Method', 'கட்டண முறை', 'ගෙවීමේ ක්‍රමය')}>
              <select name="method" style={inp}>
                <option value="">—</option>
                <option value="cash">{l('Cash', 'பணம்', 'මුදල්')}</option>
                <option value="bank_transfer">{l('Bank Transfer', 'வங்கி பரிமாற்றம்', 'බැංකු හුවමාරුව')}</option>
                <option value="cheque">{l('Cheque', 'காசோலை', 'චෙක්පත')}</option>
              </select>
            </Field>
            <Field label={t('mem_status')}>
              <select name="status" style={inp}>
                <option value="pending">{l('Pending approval', 'அங்கீகாரம் நிலுவை', 'අනුමැතිය පොරොත්තු')}</option>
                <option value="approved">{l('Approve now', 'இப்போது அங்கீகரி', 'දැන් අනුමත කරන්න')}</option>
              </select>
            </Field>
          </div>
          <Field label={l('Notes', 'குறிப்புகள்', 'සටහන්')} style={{ marginTop: 8 }}>
            <textarea name="notes" style={{ ...inp, height: 70, resize: 'vertical' }} placeholder={l('Optional notes', 'விருப்பக் குறிப்புகள்', 'විකල්ප සටහන්')} />
          </Field>
        </Card>

        <Card title={l('Bill / Receipt Attachment', 'பில் / ரசீது இணைப்பு', 'බිල්පත / රිසිට්පත')}>
          <Field label={l('Upload Bill (image or PDF)', 'பில்லை பதிவேற்று (படம் அல்லது PDF)', 'බිල්පත උඩුගත කරන්න (පින්තූරය හෝ PDF)')}>
            <input name="bill" type="file" accept="image/*,.pdf" style={{ fontSize: 14 }} />
          </Field>
        </Card>

        <div style={{ display: 'flex', gap: 12 }}>
          <button type="submit" style={submitBtn}>{t('btn_save')}</button>
          <Link href="/expenses" style={cancelBtn}>{t('btn_cancel')}</Link>
        </div>
      </form>
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontWeight: 600, marginBottom: 16, fontSize: 14, color: 'var(--color-deep-teal)' }}>{title}</div>
      {children}
    </div>
  )
}

function Field({ label, children, style }: { label: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, ...style }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</label>
      {children}
    </div>
  )
}

const grid2: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 8 }
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '12px 24px', fontSize: 15, textDecoration: 'none', display: 'inline-block' }
