import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { createBranch, deactivateBranch } from './actions'

const TYPES = [
  { value: 'masjid',           label: 'Masjid' },
  { value: 'jumma',            label: 'Jumma Masjid' },
  { value: 'thakkiya',         label: 'Thakkiya' },
  { value: 'madrasa_attached', label: 'Madrasa (Attached)' },
  { value: 'other',            label: 'Other' },
]

export default async function BranchesPage({ searchParams }: { searchParams: { error?: string } }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const admin = createAdminClient()

  const [{ t }, activeId] = await Promise.all([getServerT(), getActiveMasjidId()])
  const { data: active } = await admin.from('masjids').select('id, name, parent_masjid_id').eq('id', activeId).maybeSingle()
  const parentId = active?.parent_masjid_id ?? active?.id ?? ''

  const { data: parent } = await admin.from('masjids').select('id, name').eq('id', parentId).maybeSingle()
  const { data: branches } = await admin
    .from('masjids').select('id, name, type, status, district').eq('parent_masjid_id', parentId).order('name')

  // member counts per masjid (head + branches)
  const ids = [parentId, ...(branches ?? []).map(b => b.id)]
  const counts: Record<string, number> = {}
  for (const id of ids) {
    const { count } = await admin.from('members').select('*', { count: 'exact', head: true }).eq('masjid_id', id).eq('status', 'active')
    counts[id] = count ?? 0
  }

  return (
    <div style={{ maxWidth: 760 }}>
      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('nav_settings')}</div>
          <h1 className="prm-title">{t('nav_branches').replace(/^\s*↳\s*/, '')}</h1>
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 20 }}>
        Add branch masjids under <strong>{parent?.name}</strong>. You&apos;ll manage them all from this login —
        use the masjid switcher in the top bar to pick which one you&apos;re working on.
      </p>

      {searchParams.error && (
        <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', color: '#991b1b', borderRadius: 10, padding: '12px 14px', fontSize: 13, fontWeight: 600, marginBottom: 16 }}>
          ⚠ {searchParams.error}
        </div>
      )}

      <div className="form-split">
        {/* List */}
        <div className="dash-card table-wrap" style={{ padding: 0 }}>
          <table className="prm-table">
            <thead><tr>{['Masjid', 'Type', 'Members', 'Status', ''].map(h => <th key={h} className="prm-th">{h}</th>)}</tr></thead>
            <tbody>
              <tr>
                <td style={{ padding: '11px 14px', fontWeight: 700 }}>{parent?.name} <span style={{ fontSize: 10, background: '#e0f2fe', color: '#0369a1', padding: '1px 7px', borderRadius: 999, fontWeight: 700, marginLeft: 4 }}>HEAD</span></td>
                <td style={{ padding: '11px 14px', color: 'var(--color-text-secondary)' }}>—</td>
                <td style={{ padding: '11px 14px', fontWeight: 700 }}>{counts[parentId] ?? 0}</td>
                <td style={{ padding: '11px 14px' }}><Badge ok>active</Badge></td>
                <td />
              </tr>
              {(branches ?? []).map(b => (
                <tr key={b.id}>
                  <td style={{ padding: '11px 14px', fontWeight: 600 }}>↳ {b.name}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>{b.type.replace(/_/g, ' ')}</td>
                  <td style={{ padding: '11px 14px', fontWeight: 700 }}>{counts[b.id] ?? 0}</td>
                  <td style={{ padding: '11px 14px' }}><Badge ok={b.status === 'active'}>{b.status}</Badge></td>
                  <td style={{ padding: '11px 14px' }}>
                    {b.status === 'active' && (
                      <form action={deactivateBranch.bind(null, b.id)}>
                        <button type="submit" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontWeight: 700 }}>Deactivate</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {(branches ?? []).length === 0 && (
                <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center', color: 'var(--color-text-secondary)' }}>No branches yet. Add one on the right.</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Add branch */}
        <div className="dash-card">
          <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>Add Branch</div>
          <form action={createBranch} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Field label="Branch Name *"><input name="name" required style={inp} placeholder="e.g. Wellawatte Branch" /></Field>
            <Field label="Type *">
              <select name="type" required style={inp}>{TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label="District"><input name="district" style={inp} /></Field>
              <Field label="City"><input name="city" style={inp} /></Field>
            </div>
            <button type="submit" style={submitBtn}>Create Branch</button>
            <p style={{ fontSize: 11, color: 'var(--color-text-secondary)', margin: 0 }}>
              The branch starts empty. Switch to it from the top bar, then add its members, staff, income and expenses.
            </p>
          </form>
        </div>
      </div>
    </div>
  )
}

function Badge({ ok, children }: { ok?: boolean; children: React.ReactNode }) {
  return <span style={{ background: ok ? '#dcfce7' : '#f3f4f6', color: ok ? '#166534' : '#6b7280', padding: '2px 9px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{children}</span>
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
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '11px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
