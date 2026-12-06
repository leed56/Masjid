import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { formatDate } from '@masjidhub/utils'
import { addLeave, deleteLeave } from './actions'

const LEAVE_TYPES: { value: string; label: string }[] = [
  { value: 'annual',    label: 'Annual Leave' },
  { value: 'sick',      label: 'Sick Leave' },
  { value: 'emergency', label: 'Emergency' },
  { value: 'haj',       label: 'Haj / Umrah' },
  { value: 'unpaid',    label: 'Unpaid Leave' },
  { value: 'other',     label: 'Other' },
]
const TYPE_LABEL = Object.fromEntries(LEAVE_TYPES.map(t => [t.value, t.label]))
const ROLE_LABELS: Record<string, string> = {
  head_moulavi: 'Head Moulavi', assistant_moulavi: 'Asst. Moulavi', muazzin: 'Muazzin',
  madarsa_teacher: 'Madarsa Teacher', cleaner: 'Cleaner', security: 'Security',
  office_helper: 'Office Helper', ramadan_temp: 'Ramadan Temp', guest_speaker: 'Guest Speaker',
}

export default async function StaffLeavePage({
  searchParams,
}: { searchParams: { masjid_id?: string } }) {
  const supabase = await createClient()
  const [{ data: masjids }, activeMid, { t, l }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const leaveTypes = [
    { value: 'annual',    label: l('Annual Leave', 'வருடாந்த விடுப்பு', 'වාර්ෂික නිවාඩු') },
    { value: 'sick',      label: l('Sick Leave', 'மருத்துவ விடுப்பு', 'අසනීප නිවාඩු') },
    { value: 'emergency', label: l('Emergency', 'அவசர விடுப்பு', 'හදිසි නිවාඩු') },
    { value: 'haj',       label: l('Haj / Umrah', 'ஹஜ் / உம்ரா', 'හජ් / උම්රා') },
    { value: 'unpaid',    label: l('Unpaid Leave', 'சம்பளமற்ற விடுப்பு', 'වැටුප් රහිත නිවාඩු') },
    { value: 'other',     label: l('Other', 'மற்றவை', 'වෙනත්') },
  ]
  const typeLabelMap = Object.fromEntries(leaveTypes.map(x => [x.value, x.label]))
  const roleLabelMap: Record<string, string> = {
    head_moulavi:      l('Head Moulavi', 'தலைமை மௌலவி', 'ප්‍රධාන මෞලවි'),
    assistant_moulavi: l('Asst. Moulavi', 'உதவி மௌலவி', 'සහකාර මෞලවි'),
    muazzin:           l('Muazzin', 'முஅத்தின்', 'මුඅද්දින්'),
    madarsa_teacher:   l('Madarsa Teacher', 'மதரஸா ஆசிரியர்', 'මද්‍රසා ගුරු'),
    cleaner:           l('Cleaner', 'துப்புரவாளர்', 'පිරිසිදු කරන්නා'),
    security:          l('Security', 'காவலர்', 'ආරක්ෂක'),
    office_helper:     l('Office Helper', 'அலுவலக உதவியாளர்', 'කාර්යාල සහායක'),
    ramadan_temp:      l('Ramadan Staff', 'ரமழான் ஊழியர்', 'රමළාන් කාර්ය මණ්ඩලය'),
    guest_speaker:     l('Guest Speaker', 'விருந்தினர் பேச்சாளர்', 'ආරාධිත කථික'),
  }
  const masjidId = searchParams.masjid_id ?? activeMid ?? masjids?.[0]?.id ?? ''
  const todayStr = new Date().toISOString().split('T')[0]

  const { data: staff } = await supabase
    .from('staff').select('id, full_name, role').eq('masjid_id', masjidId).eq('status', 'active').order('full_name')

  const { data: leaves } = await supabase
    .from('staff_leave_requests')
    .select('*, staff(full_name, role)')
    .eq('masjid_id', masjidId)
    .order('start_date', { ascending: false })
    .limit(200)

  const all      = leaves ?? []
  const today    = todayStr ?? ''
  const current  = all.filter(l => l.start_date <= today && l.end_date >= today)
  const upcoming = all.filter(l => l.start_date > today)
  const past     = all.filter(l => l.end_date < today)

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 6 }}>
        <h1 style={{ fontSize: 22, fontWeight: 700 }}>{t('nav_leave')}</h1>
        <a href={`/staff?masjid_id=${masjidId}`} style={{ background: 'var(--color-primary-green)', color: 'white', borderRadius: 8, padding: '8px 16px', fontSize: 13, fontWeight: 600, textDecoration: 'none' }}>+ {t('btn_manage')} {t('nav_staff')}</a>
      </div>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 20 }}>
        {l(
          'Record board-approved leave here — staff member, the dates, and how many days. Staff are added in the Staff section.',
          'நிர்வாக சபை அங்கீகரித்த விடுப்புகளை இங்கே பதிவு செய்யுங்கள் — பணியாளர், திகதிகள் மற்றும் நாட்கள். பணியாளர்களை "பணியாளர்கள்" பகுதியில் சேர்க்கலாம்.',
          'පාලක මණ්ඩලය අනුමත කළ නිවාඩු මෙහි සටහන් කරන්න — කාර්ය මණ්ඩල සාමාජිකයා, දිනයන් සහ දින ගණන. කාර්ය මණ්ඩලය "කාර්ය මණ්ඩලය" කොටසේ එක් කරන්න.'
        )}
      </p>

      {(masjids ?? []).length > 1 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
          {(masjids ?? []).map(m => (
            <a key={m.id} href={`/staff/leave?masjid_id=${m.id}`}
              style={{ padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 500, textDecoration: 'none', background: masjidId === m.id ? 'var(--color-deep-teal)' : 'white', color: masjidId === m.id ? 'white' : 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)' }}>
              {m.name}
            </a>
          ))}
        </div>
      )}

      <div className="grid-3" style={{ marginBottom: 24 }}>
        <Stat label={l('On Leave Now', 'இப்போது விடுப்பில்', 'දැනට නිවාඩු ලබා ඇති')} value={String(current.length)} color="var(--color-warning)" />
        <Stat label={l('Upcoming', 'வரவிருக்கும்', 'ඉදිරියට ඇති')} value={String(upcoming.length)} color="var(--color-deep-teal)" />
        <Stat label={l('Active Staff', 'செயலில் உள்ள பணியாளர்கள்', 'සක්‍රිය කාර්ය මණ්ඩලය')} value={String((staff ?? []).length)} color="var(--color-primary-green)" />
      </div>

      <div className="form-split">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <LeaveTable
            title={l('On Leave Now', 'இப்போது விடுப்பில்', 'දැනට නිවාඩු ලබා ඇති')}
            rows={current}
            empty={l('No staff on leave today.', 'இன்று விடுப்பில் உள்ள பணியாளர்கள் யாரும் இல்லை.', 'අද නිවාඩු ලබා ඇති කාර්ය මණ්ඩලයක් නොමැත.')}
            headers={[t('tbl_staff'), t('tbl_role'), t('tbl_type'), t('tbl_from'), t('tbl_to'), t('tbl_days'), '']}
            roleLabels={roleLabelMap}
            typeLabels={typeLabelMap}
          />
          <LeaveTable
            title={l('Upcoming', 'வரவிருக்கும்', 'ඉදිරියට ඇති')}
            rows={upcoming}
            empty={l('No upcoming leave.', 'வரவிருக்கும் விடுப்புகள் எதுவும் இல்லை.', 'ඉදිරි නිවාඩු කිසිවක් නොමැත.')}
            headers={[t('tbl_staff'), t('tbl_role'), t('tbl_type'), t('tbl_from'), t('tbl_to'), t('tbl_days'), '']}
            roleLabels={roleLabelMap}
            typeLabels={typeLabelMap}
          />
          <LeaveTable
            title={l('Past', 'கடந்தவை', 'පසුගිය')}
            rows={past}
            empty={l('No past leave records.', 'கடந்த விடுப்பு பதிவுகள் எதுவும் இல்லை.', 'පසුගිය නිවාඩු වාර්තා කිසිවක් නොමැත.')}
            headers={[t('tbl_staff'), t('tbl_role'), t('tbl_type'), t('tbl_from'), t('tbl_to'), t('tbl_days'), '']}
            roleLabels={roleLabelMap}
            typeLabels={typeLabelMap}
            muted
          />
        </div>

        {/* Right: record form */}
        <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>{l('Record Leave', 'விடுப்பு பதிவு செய்', 'නිවාඩු සටහන් කරන්න')}</div>
          {(staff ?? []).length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              {l(
                'No active staff found. Add staff in Staff first.',
                'செயலில் உள்ள பணியாளர்கள் இல்லை. முதலில் "பணியாளர்கள்" பகுதியில் சேர்க்கவும்.',
                'සක්‍රිය කාර්ය මණ්ඩලයක් හමු නොවීය. පළමුව "කාර්ය මණ්ඩලය" කොටසේ එක් කරන්න.'
              )}
            </div>
          ) : (
            <form action={addLeave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input type="hidden" name="masjid_id" value={masjidId} />
              <Field label={`${t('tbl_staff')} *`}>
                <select name="staff_id" required style={inp}>
                  {(staff ?? []).map(s => <option key={s.id} value={s.id}>{s.full_name} ({roleLabelMap[s.role] ?? s.role})</option>)}
                </select>
              </Field>
              <Field label={`${t('tbl_type')} *`}>
                <select name="leave_type" required style={inp}>
                  {leaveTypes.map(lt => <option key={lt.value} value={lt.value}>{lt.label}</option>)}
                </select>
              </Field>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Field label={`${t('tbl_from')} *`}><input name="start_date" type="date" required style={inp} defaultValue={today} /></Field>
                <Field label={`${t('tbl_to')} *`}><input name="end_date" type="date" required style={inp} defaultValue={today} /></Field>
              </div>
              <Field label={l('Reason / Notes', 'காரணம் / குறிப்புகள்', 'හේතුව / සටහන්')}><textarea name="reason" rows={3} style={{ ...inp, resize: 'vertical' }} placeholder={l('Optional — e.g. board approved', 'விருப்பத்தேர்வு — உ.ம்: சபை அங்கீகாரம்', 'විකල්ප — උදා: කමිටු අනුමැතිය')} /></Field>
              <button type="submit" style={submitBtn}>{t('btn_save')}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

function LeaveTable({ title, rows, empty, headers, roleLabels, typeLabels, muted }: {
  title: string; rows: any[]; empty: string; headers: string[]; roleLabels: Record<string, string>; typeLabels: Record<string, string>; muted?: boolean
}) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 18, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', opacity: muted ? 0.85 : 1 }}>
      <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 12 }}>{title}</div>
      {rows.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{empty}</div>
      ) : (
        <div className="table-wrap">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
            <thead>
              <tr style={{ background: 'var(--color-neutral-light)' }}>
                {headers.map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => {
                const st = row.staff as any
                return (
                  <tr key={row.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>{st?.full_name ?? '—'}</td>
                    <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{roleLabels[st?.role] ?? st?.role ?? ''}</td>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{typeLabels[row.leave_type] ?? row.leave_type}</td>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{formatDate(row.start_date)}</td>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{formatDate(row.end_date)}</td>
                    <td style={{ padding: '8px 12px', fontWeight: 700 }}>{row.days}</td>
                    <td style={{ padding: '8px 12px' }}>
                      <form action={deleteLeave.bind(null, row.id)}>
                        <button type="submit" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '3px 8px', fontSize: 12, cursor: 'pointer', fontWeight: 700 }}>✕</button>
                      </form>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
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
