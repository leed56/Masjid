import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { updateStaff } from '../../actions'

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

export default async function EditStaffPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()
  const { data: s } = await supabase.from('staff').select('*').eq('id', params.id).maybeSingle()
  if (!s) notFound()

  return (
    <div style={{ maxWidth: 760 }}>
      <Link href="/staff" style={{ color: 'var(--color-text-secondary)', fontSize: 13, textDecoration: 'none' }}>← Staff</Link>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 20px' }}>Edit {s.full_name}</h1>

      <form action={updateStaff.bind(null, s.id)} style={{ background: 'white', borderRadius: 12, padding: 22, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Field label="Full Name *"><input name="full_name" required style={inp} defaultValue={s.full_name ?? ''} /></Field>
        <Field label="Role *">
          <select name="role" required style={inp} defaultValue={s.role}>
            {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
        </Field>
        <Field label="Phone"><input name="phone" type="tel" style={inp} defaultValue={s.phone ?? ''} /></Field>
        <Field label="Address"><input name="address" style={inp} defaultValue={s.address ?? ''} /></Field>
        <div style={grid2}>
          <Field label="Start Date"><input name="start_date" type="date" style={inp} defaultValue={s.start_date ?? ''} /></Field>
          <Field label="Salary (LKR)"><input name="salary_amount" type="number" min={0} step="any" style={inp} defaultValue={s.salary_amount ?? ''} /></Field>
        </div>
        <Field label="Salary Cycle">
          <select name="salary_cycle" style={inp} defaultValue={s.salary_cycle ?? 'monthly'}>
            <option value="monthly">Monthly</option>
            <option value="weekly">Weekly</option>
            <option value="per_event">Per Event</option>
            <option value="per_class">Per Class</option>
          </select>
        </Field>
        <Field label="Bank Details"><input name="bank_details" style={inp} defaultValue={s.bank_details ?? ''} /></Field>
        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button type="submit" style={submitBtn}>Save Changes</button>
          <Link href="/staff" style={cancelBtn}>Cancel</Link>
        </div>
      </form>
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
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '11px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '11px 20px', fontSize: 14, textDecoration: 'none', display: 'inline-block' }
