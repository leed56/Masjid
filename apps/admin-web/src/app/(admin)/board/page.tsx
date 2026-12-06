import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { addBoardMember, deleteBoardMember, endCurrentTerm } from './actions'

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
const POS_LABEL = Object.fromEntries(POSITIONS.map(p => [p.value, p.label]))

const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
const fmtMY   = (d?: string | null) => d ? new Date(d).toLocaleDateString('en-LK', { month: 'short', year: 'numeric' }) : '—'

type BoardMember = { id: string; name: string; position: string; phone: string | null; term_start: string | null; term_end: string | null }

export default async function BoardPage() {
  const supabase = await createClient()
  const [{ t }, masjidId] = await Promise.all([getServerT(), getActiveMasjidId()])
  const today    = new Date().toISOString().split('T')[0]

  const { data: all } = await supabase
    .from('board_members')
    .select('id, name, position, phone, term_start, term_end')
    .eq('masjid_id', masjidId)
    .eq('status', 'active')
    .order('sort_order', { ascending: true })
    .order('name', { ascending: true })

  const members = (all ?? []) as BoardMember[]
  const current = members.filter(m => !m.term_end)
  const past    = members.filter(m => m.term_end)

  // Group past members into committees by their shared end date (archived together)
  const groupsMap = new Map<string, BoardMember[]>()
  for (const m of past) {
    const key = m.term_end as string
    if (!groupsMap.has(key)) groupsMap.set(key, [])
    groupsMap.get(key)!.push(m)
  }
  const pastGroups = [...groupsMap.entries()]
    .map(([end, list]) => ({
      end,
      start: list.map(m => m.term_start).filter(Boolean).sort()[0] ?? null,
      list,
    }))
    .sort((a, b) => b.end.localeCompare(a.end))

  const servingSince = current.map(m => m.term_start).filter(Boolean).sort()[0] ?? null

  return (
    <div>
      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('dash_eyebrow_team')}</div>
          <h1 className="prm-title">{t('nav_board')}</h1>
        </div>
      </div>
      <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 20 }}>
        The elected committee — their positions, names and tenure. When a term ends, archive it and the names stay on record under Past Committees.
      </p>

      <div className="form-split">
        {/* Current committee */}
        <div style={{ background: 'white', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 16px', borderBottom: '1px solid var(--color-neutral-light)', flexWrap: 'wrap' }}>
            <div>
              <div style={{ fontWeight: 700, color: 'var(--color-deep-teal)' }}>Current Committee</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                {current.length} member{current.length === 1 ? '' : 's'}{servingSince ? ` · serving since ${fmtDate(servingSince)}` : ''}
              </div>
            </div>
            {current.length > 0 && (
              <details>
                <summary style={{ listStyle: 'none', cursor: 'pointer', background: 'var(--color-light-cream)', color: 'var(--color-deep-teal)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '6px 12px', fontSize: 12, fontWeight: 700 }}>
                  End term & archive
                </summary>
                <form action={endCurrentTerm.bind(null, masjidId)} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
                  <input type="date" name="end_date" defaultValue={today} style={{ ...inp, width: 'auto', padding: '6px 10px' }} />
                  <button type="submit" style={{ background: '#b45309', color: 'white', border: 'none', borderRadius: 8, padding: '7px 12px', fontSize: 12, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>Archive</button>
                </form>
              </details>
            )}
          </div>
          <div className="table-wrap">
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
              <thead>
                <tr style={{ background: 'var(--color-neutral-light)' }}>
                  {['Position', 'Name', 'Phone', 'Since', ''].map(h => (
                    <th key={h} style={th}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {current.length === 0 && (
                  <tr><td colSpan={5} style={{ textAlign: 'center', padding: 32, color: 'var(--color-text-secondary)' }}>No serving committee yet. Add members on the right.</td></tr>
                )}
                {current.map(m => (
                  <tr key={m.id} style={{ borderTop: '1px solid var(--color-neutral-light)' }}>
                    <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--color-deep-teal)', whiteSpace: 'nowrap' }}>{POS_LABEL[m.position] ?? m.position}</td>
                    <td style={{ padding: '10px 14px', fontWeight: 600 }}>{m.name}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)' }}>{m.phone ?? '—'}</td>
                    <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{fmtDate(m.term_start)}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link href={`/board/${m.id}/edit`} style={{ background: 'var(--color-light-cream)', color: 'var(--color-deep-teal)', border: '1px solid var(--color-neutral-light)', borderRadius: 6, padding: '4px 10px', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>Edit</Link>
                        <form action={deleteBoardMember.bind(null, m.id)}>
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
          <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>Add Board Member</div>
          <form action={addBoardMember} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="masjid_id" value={masjidId} />
            <Field label="Position *">
              <select name="position" required style={inp}>
                {POSITIONS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </Field>
            <Field label="Full Name *"><input name="name" required style={inp} /></Field>
            <Field label="Phone"><input name="phone" type="tel" style={inp} /></Field>
            <Field label="Email"><input name="email" type="email" style={inp} /></Field>
            <Field label="Term start"><input name="term_start" type="date" defaultValue={today} style={inp} /></Field>
            <button type="submit" style={submitBtn}>Add Member</button>
          </form>
        </div>
      </div>

      {/* Past committees */}
      {pastGroups.length > 0 && (
        <div style={{ marginTop: 32 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--color-deep-teal)', marginBottom: 4 }}>Past Committees</h2>
          <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 14 }}>A permanent record of who served, and when.</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {pastGroups.map((g, i) => (
              <details key={g.end} open={i === 0} style={{ background: 'white', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', overflow: 'hidden' }}>
                <summary style={{ listStyle: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '14px 16px' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 700, color: 'var(--color-deep-teal)' }}>{fmtMY(g.start)} – {fmtMY(g.end)}</span>
                    <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{g.list.length} member{g.list.length === 1 ? '' : 's'}</span>
                  </span>
                  <span style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>Term ended {fmtDate(g.end)}</span>
                </summary>
                <div className="table-wrap" style={{ borderTop: '1px solid var(--color-neutral-light)' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
                    <thead>
                      <tr style={{ background: 'var(--color-neutral-light)' }}>
                        {['Position', 'Name', 'Phone', 'Tenure'].map(h => <th key={h} style={th}>{h}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {g.list.map(m => (
                        <tr key={m.id} style={{ borderTop: '1px solid var(--color-neutral-light)' }}>
                          <td style={{ padding: '10px 14px', fontWeight: 700, color: 'var(--color-deep-teal)', whiteSpace: 'nowrap' }}>{POS_LABEL[m.position] ?? m.position}</td>
                          <td style={{ padding: '10px 14px', fontWeight: 600 }}>{m.name}</td>
                          <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)' }}>{m.phone ?? '—'}</td>
                          <td style={{ padding: '10px 14px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }}>{fmtDate(m.term_start)} – {fmtDate(m.term_end)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            ))}
          </div>
        </div>
      )}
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
const th: React.CSSProperties = { textAlign: 'left', padding: '10px 14px', fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' }
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '11px', fontSize: 14, fontWeight: 600, cursor: 'pointer', marginTop: 4 }
