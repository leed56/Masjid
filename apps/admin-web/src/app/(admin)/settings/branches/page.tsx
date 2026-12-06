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

  const [{ t, l }, activeId] = await Promise.all([getServerT(), getActiveMasjidId()])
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
        {l(
          `Add branch masjids under ${parent?.name ?? ''}. Manage them all from this login using the switcher in the top bar.`,
          `${parent?.name ?? ''} கீழ் கிளை மஸ்ஜிதுகளைச் சேர்க்கவும். மேல் பட்டியில் உள்ள மாற்றி மூலம் அனைத்தையும் நிர்வகிக்கலாம்.`,
          `${parent?.name ?? ''} යටතේ ශාඛා මස්ජිද එක් කරන්න. ඉහළ තීරුවේ මාරුකරණය මඟින් සියල්ල කළමනාකරණය කරන්න.`
        )}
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
            <thead><tr>{[l('Masjid', 'மஸ்ஜித்', 'මස්ජිදය'), t('tbl_type'), t('nav_members'), t('mem_status'), ''].map(h => <th key={h} className="prm-th">{h}</th>)}</tr></thead>
            <tbody>
              <tr>
                <td style={{ padding: '11px 14px', fontWeight: 700 }}>{parent?.name} <span style={{ fontSize: 10, background: '#e0f2fe', color: '#0369a1', padding: '1px 7px', borderRadius: 999, fontWeight: 700, marginLeft: 4 }}>{l('HEAD', 'தலைமை', 'ප්‍රධාන')}</span></td>
                <td style={{ padding: '11px 14px', color: 'var(--color-text-secondary)' }}>—</td>
                <td style={{ padding: '11px 14px', fontWeight: 700 }}>{counts[parentId] ?? 0}</td>
                <td style={{ padding: '11px 14px' }}><Badge ok>{t('status_active')}</Badge></td>
                <td />
              </tr>
              {(branches ?? []).map(b => (
                <tr key={b.id}>
                  <td style={{ padding: '11px 14px', fontWeight: 600 }}>↳ {b.name}</td>
                  <td style={{ padding: '11px 14px', color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>{b.type.replace(/_/g, ' ')}</td>
                  <td style={{ padding: '11px 14px', fontWeight: 700 }}>{counts[b.id] ?? 0}</td>
                  <td style={{ padding: '11px 14px' }}><Badge ok={b.status === 'active'}>{b.status === 'active' ? t('status_active') : t('status_inactive')}</Badge></td>
                  <td style={{ padding: '11px 14px' }}>
                    {b.status === 'active' && (
                      <form action={deactivateBranch.bind(null, b.id)}>
                        <button type="submit" style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontWeight: 700 }}>{l('Deactivate', 'செயலிழக்கச் செய்', 'අක්‍රිය කරන්න')}</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {(branches ?? []).length === 0 && (
                <tr><td colSpan={5} style={{ padding: 24, textAlign: 'center', color: 'var(--color-text-secondary)' }}>{l('No branches yet. Add one on the right.', 'கிளைகள் எதுவும் இல்லை. வலதுபுறத்தில் ஒன்றைச் சேர்க்கவும்.', 'තවම ශාඛා නොමැත. දකුණු පසින් එකක් එක් කරන්න.')}</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Add branch */}
        <div className="dash-card">
          <div style={{ fontWeight: 700, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>{l('Add Branch', 'கிளை சேர்', 'ශාඛාවක් එක් කරන්න')}</div>
          <form action={createBranch} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <Field label={`${l('Branch Name', 'கிளையின் பெயர்', 'ශාඛාවේ නම')} *`}><input name="name" required style={inp} placeholder={l('e.g. Wellawatte Branch', 'உ.ம்: வெள்ளவத்தை கிளை', 'උදා: වැල්ලවත්ත ශාඛාව')} /></Field>
            <Field label={`${t('tbl_type')} *`}>
              <select name="type" required style={inp}>{TYPES.map(tp => <option key={tp.value} value={tp.value}>{tp.label}</option>)}</select>
            </Field>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <Field label={l('District', 'மாவட்டம்', 'දිස්ත්‍රික්කය')}><input name="district" style={inp} /></Field>
              <Field label={l('City', 'நகரம்', 'නගරය')}><input name="city" style={inp} /></Field>
            </div>
            <button type="submit" style={submitBtn}>{l('Create Branch', 'கிளையை உருவாக்கு', 'ශාඛාව සාදන්න')}</button>
            <p style={{ fontSize: 11, color: 'var(--color-text-secondary)', margin: 0 }}>
              {l(
                'The branch starts empty. Switch to it from the top bar, then add its members, staff, income and expenses.',
                'புதிய கிளை காலியாகத் தொடங்கும். மேல் பட்டியிலிருந்து அதற்கு மாறி உறுப்பினர்கள் மற்றும் கணக்குகளைச் சேர்க்கவும்.',
                'නව ශාඛාව හිස්ව ආරම්භ වේ. ඉහළ තීරුවෙන් එයට මාරු වී සාමාජිකයන් සහ ගිණුම් එක් කරන්න.'
              )}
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
