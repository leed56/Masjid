import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { formatLKR } from '@masjidhub/utils'
import { addStaff, setStaffInactive } from './actions'

const ROLES = [
  { value: 'head_moulavi',      label: 'Head Moulavi' },
  { value: 'assistant_moulavi', label: 'Asst. Moulavi' },
  { value: 'muazzin',           label: 'Muazzin' },
  { value: 'madarsa_teacher',   label: 'Madarsa Teacher' },
  { value: 'cleaner',           label: 'Cleaner' },
  { value: 'security',          label: 'Security' },
  { value: 'office_helper',     label: 'Office Helper' },
  { value: 'ramadan_temp',      label: 'Ramadan Staff' },
  { value: 'guest_speaker',     label: 'Guest Speaker' },
]
const ROLE_LABEL = Object.fromEntries(ROLES.map(r => [r.value, r.label]))

export default async function StaffPage({
  searchParams,
}: { searchParams: { masjid_id?: string } }) {
  const supabase = await createClient()
  const [{ data: masjids }, activeMid, { t, l }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const roles = [
    { value: 'head_moulavi',      label: l('Head Moulavi', 'தலைமை மௌலவி', 'ප්‍රධාන මෞලවි') },
    { value: 'assistant_moulavi', label: l('Asst. Moulavi', 'உதவி மௌலவி', 'සහකාර මෞලවි') },
    { value: 'muazzin',           label: l('Muazzin', 'முஅத்தின்', 'මුඅද්දින්') },
    { value: 'madarsa_teacher',   label: l('Madarsa Teacher', 'மதரஸா ஆசிரியர்', 'මද්‍රසා ගුරු') },
    { value: 'cleaner',           label: l('Cleaner', 'துப்புரவாளர்', 'පිරිසිදු කරන්නා') },
    { value: 'security',          label: l('Security', 'காவலர்', 'ආරක්ෂක') },
    { value: 'office_helper',     label: l('Office Helper', 'அலுவலக உதவியாளர்', 'කාර්යාල සහායක') },
    { value: 'ramadan_temp',      label: l('Ramadan Staff', 'ரமழான் ஊழியர்', 'රමළාන් කාර්ය මණ්ඩලය') },
    { value: 'guest_speaker',     label: l('Guest Speaker', 'விருந்தினர் பேச்சாளர்', 'ආරාධිත කථික') },
  ]
  const roleLabel = Object.fromEntries(roles.map(r => [r.value, r.label]))
  const masjidId = searchParams.masjid_id ?? activeMid ?? masjids?.[0]?.id ?? ''

  const { data: staff } = await supabase
    .from('staff').select('*').eq('masjid_id', masjidId).eq('status', 'active').order('role')

  return (
    <div>
      <div className="prm-head" style={{ marginBottom: 6 }}>
        <div>
          <div className="prm-eyebrow">{t('dash_eyebrow_team')}</div>
          <h1 className="prm-title">{t('nav_staff')}</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link href="/staff/leave" style={linkBtn}>🌴 {t('nav_leave')} →</Link>
          <Link href="/salaries" style={linkBtn}>💰 {t('nav_salaries')} →</Link>
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 20 }}>
        {l(
          'Add your masjid staff here — Moulavi, Asst. Moulavi, Muazzin, Madarsa teachers and others. Once added, they appear in Staff Leave and Salaries.',
          'உங்கள் மஸ்ஜித் பணியாளர்களை இங்கே சேர்க்கவும் — மௌலவி, உதவி மௌலவி, முஅத்தின், மதரஸா ஆசிரியர்கள் மற்றும் பிறர். சேர்த்தவுடன் அவர்கள் விடுப்பு மற்றும் சம்பளப் பகுதிகளில் தோன்றுவார்கள்.',
          'ඔබේ මස්ජිදයේ කාර්ය මණ්ඩලය මෙහි එක් කරන්න — මෞලවි, සහකාර මෞලවි, මුඅද්දින්, මද්‍රසා ගුරුවරුන් සහ අනෙකුත් අය. එක් කළ පසු ඔවුන් නිවාඩු සහ වැටුප් කොටස්වල දිස්වනු ඇත.'
        )}
      </p>

      <div className="form-split">
        {/* Directory */}
        <div className="dash-card table-wrap" style={{ padding: 0 }}>
          <div>
            <table className="prm-table">
              <thead>
                <tr>
                  {[t('mem_full_name'), t('tbl_role'), t('mem_phone'), l('Address', 'முகவரி', 'ලිපිනය'), l('Salary', 'சம்பளம்', 'වැටුප'), ''].map(h => (
                    <th key={h} className="prm-th">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(staff ?? []).length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>{l('No staff yet. Add your first staff member on the right.', 'பணியாளர்கள் யாரும் இல்லை. வலதுபுறத்தில் முதல் பணியாளரைச் சேர்க்கவும்.', 'තවම කාර්ය මණ්ඩලයක් නොමැත. දකුණු පසින් පළමු සාමාජිකයා එක් කරන්න.')}</td></tr>
                )}
                {(staff ?? []).map(s => (
                  <tr key={s.id} style={{ borderTop: '1px solid var(--color-neutral-light)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>{s.full_name}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-deep-teal)', fontWeight: 600, whiteSpace: 'nowrap' }}>{roleLabel[s.role] ?? s.role}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{s.phone ?? '—'}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)' }}>{s.address ?? '—'}</td>
                    <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>{s.salary_amount ? formatLKR(s.salary_amount) : '—'}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link href={`/staff/${s.id}/edit`} style={{ background: 'var(--color-light-cream)', color: 'var(--color-deep-teal)', border: '1px solid var(--color-neutral-light)', borderRadius: 6, padding: '4px 10px', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>{t('btn_edit')}</Link>
                        <form action={setStaffInactive.bind(null, s.id)}>
                          <button type="submit" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontWeight: 700 }}>{t('btn_delete')}</button>
                        </form>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add form */}
        <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>{l('Add Staff Member', 'பணியாளரைச் சேர்', 'කාර්ය මණ්ඩල සාමාජිකයෙකු එක් කරන්න')}</div>
          <form action={addStaff} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="masjid_id" value={masjidId} />
            <Field label={`${t('mem_full_name')} *`}><input name="full_name" required style={inp} /></Field>
            <Field label={`${t('tbl_role')} *`}>
              <select name="role" required style={inp}>
                {roles.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </Field>
            <Field label={t('mem_phone')}><input name="phone" type="tel" style={inp} /></Field>
            <Field label={l('Address', 'முகவரி', 'ලිපිනය')}><input name="address" style={inp} /></Field>
            <div style={grid2}>
              <Field label={l('Start Date', 'தொடக்கத் திகதி', 'ආරම්භක දිනය')}><input name="start_date" type="date" style={inp} defaultValue={new Date().toISOString().split('T')[0]} /></Field>
              <Field label={l('Salary (LKR)', 'சம்பளம் (LKR)', 'වැටුප (LKR)')}><input name="salary_amount" type="number" min={0} step="any" style={inp} /></Field>
            </div>
            <Field label={l('Salary Cycle', 'சம்பள சுழற்சி', 'වැටුප් චක්‍රය')}>
              <select name="salary_cycle" style={inp}>
                <option value="monthly">{l('Monthly', 'மாதாந்தம்', 'මාසික')}</option>
                <option value="weekly">{l('Weekly', 'வாராந்தம்', 'සතිපතා')}</option>
                <option value="per_event">{l('Per Event', 'நிகழ்வுக்கு', 'වැඩසටහනකට')}</option>
                <option value="per_class">{l('Per Class', 'வகுப்புக்கு', 'පන්තියකට')}</option>
              </select>
            </Field>
            <Field label={l('Bank Details', 'வங்கி விவரங்கள்', 'බැංකු විස්තර')}><input name="bank_details" style={inp} placeholder={l('Bank / account number', 'வங்கி / கணக்கு எண்', 'බැංකුව / ගිණුම් අංකය')} /></Field>
            <button type="submit" style={submitBtn}>{t('btn_add')}</button>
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
const grid2: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '11px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
const linkBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 14px', fontSize: 13, fontWeight: 600, textDecoration: 'none' }
