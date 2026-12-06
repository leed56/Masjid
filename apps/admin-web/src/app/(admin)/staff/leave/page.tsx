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
  const [{ data: masjids }, activeMid, { t }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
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
        Record board-approved leave here — staff member, the dates, and how many days.
        Staff are added in the <strong>Staff</strong> section.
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
        <Stat label="On Leave Now"   value={String(current.length)}  color="var(--color-warning)" />
        <Stat label="Upcoming"       value={String(upcoming.length)} color="var(--color-deep-teal)" />
        <Stat label="Active Staff"   value={String((staff ?? []).length)} color="var(--color-primary-green)" />
      </div>

      <div className="form-split">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <LeaveTable title="On Leave Now"  rows={current}  today={today} empty="No staff on leave today." />
          <LeaveTable title="Upcoming"      rows={upcoming} today={today} empty="No upcoming leave." />
          <LeaveTable title="Past"          rows={past}     today={today} empty="No past leave records." muted />
        </div>

        {/* Right: record form */}
        <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>Record Leave</div>
          {(staff ?? []).length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              No active staff found. Add staff in <strong>Salaries → Add Staff</strong> first.
            </div>
          ) : (
            <form action={addLeave} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <input type="hidden" name="masjid_id" value={masjidId} />
              <Field label="Staff Member *">
                <select name="staff_id" required style={inp}>
                  {(staff ?? []).map(s => <option key={s.id} value={s.id}>{s.full_name} ({ROLE_LABELS[s.role] ?? s.role})</option>)}
                </select>
              </Field>
              <Field label="Leave Type *">
                <select name="leave_type" required style={inp}>
                  {LEAVE_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <Field label="From *"><input name="start_date" type="date" required style={inp} defaultValue={today} /></Field>
                <Field label="To *"><input name="end_date" type="date" required style={inp} defaultValue={today} /></Field>
              </div>
              <Field label="Reason / Notes"><textarea name="reason" rows={3} style={{ ...inp, resize: 'vertical' }} placeholder="Optional — e.g. board approved on 20 Jun" /></Field>
              <button type="submit" style={submitBtn}>Save Leave Record</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

function LeaveTable({ title, rows, today, empty, muted }: { title: string; rows: any[]; today: string; empty: string; muted?: boolean }) {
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
                {['Staff', 'Role', 'Type', 'From', 'To', 'Days', ''].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(l => {
                const st = l.staff as any
                return (
                  <tr key={l.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                    <td style={{ padding: '8px 12px', fontWeight: 600, whiteSpace: 'nowrap' }}>{st?.full_name ?? 'Staff'}</td>
                    <td style={{ padding: '8px 12px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{ROLE_LABELS[st?.role] ?? st?.role ?? ''}</td>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{TYPE_LABEL[l.leave_type] ?? l.leave_type}</td>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{formatDate(l.start_date)}</td>
                    <td style={{ padding: '8px 12px', whiteSpace: 'nowrap' }}>{formatDate(l.end_date)}</td>
                    <td style={{ padding: '8px 12px', fontWeight: 700 }}>{l.days}</td>
                    <td style={{ padding: '8px 12px' }}>
                      <form action={deleteLeave.bind(null, l.id)}>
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
