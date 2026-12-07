import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { createProject } from '../actions'

export default async function AddProjectPage() {
  const supabase = await createClient()
  const [{ data: masjids }, mid, { t, l }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const activeMasjid = (masjids ?? []).find(m => m.id === mid) ?? masjids?.[0]
  const { data: funds } = await supabase.from('funds').select('id, name, masjid_id').eq('masjid_id', mid).eq('status', 'active')

  return (
    <div style={{ maxWidth: 1040 }}>
      <Link href="/projects" style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>← {t('nav_projects')}</Link>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 24px' }}>{l('New Development Project', 'புதிய வளர்ச்சித் திட்டம்', 'නව සංවර්ධන ව්‍යාපෘතිය')}</h1>

      <form action={createProject} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card>
          <div style={grid2}>
            <Field label={`${l('Masjid', 'மஸ்ஜித்', 'මස්ජිදය')} *`}>
              <input type="hidden" name="masjid_id" value={activeMasjid?.id ?? mid ?? ''} />
              <div style={{ ...inp, background: '#f7f7f3', color: 'var(--color-text-secondary)', fontWeight: 600 }}>{activeMasjid?.name ?? '—'}</div>
            </Field>
            <Field label={l('Linked Fund', 'இணைக்கப்பட்ட நிதி', 'සම්බන්ධිත අරමුදල')}>
              <select name="fund_id" style={inp}>
                <option value="">—</option>
                {(funds ?? []).map(f => <option key={f.id} value={f.id}>{f.name}</option>)}
              </select>
            </Field>
          </div>
          <Field label={`${l('Project Title', 'திட்டத் தலைப்பு', 'ව්‍යාපෘති මාතෘකාව')} *`} style={{ marginTop: 8 }}>
            <input name="title" required style={inp} />
          </Field>
          <Field label={l('Description', 'விபரம்', 'විස්තරය')} style={{ marginTop: 8 }}>
            <textarea name="description" rows={4} style={{ ...inp, resize: 'vertical' }} />
          </Field>
          <div style={{ ...grid2, marginTop: 8 }}>
            <Field label={`${l('Target Amount (LKR)', 'இலக்கு தொகை (LKR)', 'ඉලක්ක මුදල (LKR)')} *`}>
              <input name="target_amount" type="number" min={1} required style={inp} />
            </Field>
            <div />
            <Field label={l('Start Date', 'தொடக்கத் திகதி', 'ආරම්භක දිනය')}>
              <input name="start_date" type="date" style={inp} />
            </Field>
            <Field label={l('Target Completion Date', 'இலக்கு முடிவுத் திகதி', 'ඉලක්ක අවසන් දිනය')}>
              <input name="target_date" type="date" style={inp} />
            </Field>
          </div>
          <Field label={l('Cover Image (optional)', 'முகப்புப் படம் (விருப்பம்)', 'කවර පින්තූරය (විකල්ප)')} style={{ marginTop: 8 }}>
            <input name="cover_image" type="file" accept="image/*" style={{ fontSize: 14 }} />
          </Field>
        </Card>

        <div style={{ display: 'flex', gap: 12 }}>
          <button type="submit" style={submitBtn}>{t('btn_save')}</button>
          <Link href="/projects" style={cancelBtn}>{t('btn_cancel')}</Link>
        </div>
      </form>
    </div>
  )
}

function Card({ children }: { children: React.ReactNode }) {
  return <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>
}
function Field({ label, children, style }: { label: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, ...style }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</label>
      {children}
    </div>
  )
}
const grid2: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '12px 24px', fontSize: 15, textDecoration: 'none', display: 'inline-block' }
