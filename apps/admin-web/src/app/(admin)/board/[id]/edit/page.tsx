import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { updateBoardMember } from '../../actions'

const POSITIONS = [
  { value: 'president',        label: 'President' },
  { value: 'vice_president',   label: 'Vice President' },
  { value: 'secretary',        label: 'Secretary' },
  { value: 'joint_secretary',  label: 'Joint Secretary' },
  { value: 'treasurer',        label: 'Treasurer' },
  { value: 'asst_treasurer',   label: 'Asst. Treasurer' },
  { value: 'trustee',          label: 'Trustee' },
  { value: 'advisor',          label: 'Advisor' },
  { value: 'committee_member', label: 'Committee Member' },
  { value: 'other',            label: 'Other' },
]

export default async function EditBoardMemberPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()
  const { data: m } = await supabase.from('board_members').select('*').eq('id', params.id).maybeSingle()
  if (!m) notFound()

  return (
    <div style={{ maxWidth: 760 }}>
      <Link href="/board" style={{ color: 'var(--color-text-secondary)', fontSize: 13, textDecoration: 'none' }}>← Board &amp; Committee</Link>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 20px' }}>Edit {m.name}</h1>

      <form action={updateBoardMember.bind(null, m.id)} style={{ background: 'white', borderRadius: 12, padding: 22, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Field label="Position *">
          <select name="position" required style={inp} defaultValue={m.position}>
            {POSITIONS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </Field>
        <Field label="Full Name *"><input name="name" required style={inp} defaultValue={m.name ?? ''} /></Field>
        <Field label="Phone"><input name="phone" type="tel" style={inp} defaultValue={m.phone ?? ''} /></Field>
        <Field label="Email"><input name="email" type="email" style={inp} defaultValue={m.email ?? ''} /></Field>
        <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
          <button type="submit" style={submitBtn}>Save Changes</button>
          <Link href="/board" style={cancelBtn}>Cancel</Link>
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
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '11px 24px', fontSize: 14, fontWeight: 600, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '11px 20px', fontSize: 14, textDecoration: 'none', display: 'inline-block' }
