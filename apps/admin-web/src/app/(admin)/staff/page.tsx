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
  const [{ data: masjids }, activeMid, { t }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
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
        Add your masjid staff here — Moulavi, Asst. Moulavi, Muazzin, Madarsa teachers and others.
        Once added, they appear in the <strong>Staff Leave</strong> and <strong>Salaries</strong> sections.
      </p>

      <div className="form-split">
        {/* Directory */}
        <div className="dash-card table-wrap" style={{ padding: 0 }}>
          <div>
            <table className="prm-table">
              <thead>
                <tr>
                  {['Name', 'Role', 'Phone', 'Address', 'Salary', ''].map(h => (
                    <th key={h} className="prm-th">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(staff ?? []).length === 0 && (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>No staff yet. Add your first staff member on the right.</td></tr>
                )}
                {(staff ?? []).map(s => (
                  <tr key={s.id} style={{ borderTop: '1px solid var(--color-neutral-light)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>{s.full_name}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-deep-teal)', fontWeight: 600, whiteSpace: 'nowrap' }}>{ROLE_LABEL[s.role] ?? s.role}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{s.phone ?? '—'}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)' }}>{s.address ?? '—'}</td>
                    <td style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>{s.salary_amount ? formatLKR(s.salary_amount) : '—'}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link href={`/staff/${s.id}/edit`} style={{ background: 'var(--color-light-cream)', color: 'var(--color-deep-teal)', border: '1px solid var(--color-neutral-light)', borderRadius: 6, padding: '4px 10px', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>Edit</Link>
                        <form action={setStaffInactive.bind(null, s.id)}>
                          <button type="submit" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontWeight: 700 }}>Remove</button>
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
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>Add Staff Member</div>
          <form action={addStaff} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="masjid_id" value={masjidId} />
            <Field label="Full Name *"><input name="full_name" required style={inp} /></Field>
            <Field label="Role *">
              <select name="role" required style={inp}>
                {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </Field>
            <Field label="Phone"><input name="phone" type="tel" style={inp} /></Field>
            <Field label="Address"><input name="address" style={inp} /></Field>
            <div style={grid2}>
              <Field label="Start Date"><input name="start_date" type="date" style={inp} defaultValue={new Date().toISOString().split('T')[0]} /></Field>
              <Field label="Salary (LKR)"><input name="salary_amount" type="number" min={0} step="any" style={inp} /></Field>
            </div>
            <Field label="Salary Cycle">
              <select name="salary_cycle" style={inp}>
                <option value="monthly">Monthly</option>
                <option value="weekly">Weekly</option>
                <option value="per_event">Per Event</option>
                <option value="per_class">Per Class</option>
              </select>
            </Field>
            <Field label="Bank Details"><input name="bank_details" style={inp} placeholder="Bank / account number" /></Field>
            <button type="submit" style={submitBtn}>Add Staff</button>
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
