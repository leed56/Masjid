import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { createAnnouncement } from '../actions'

export default async function AddAnnouncementPage() {
  const supabase = await createClient()
  const [{ data: masjids }, mid, { t, l }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const activeMasjid = (masjids ?? []).find(m => m.id === mid) ?? masjids?.[0]

  const categories = [
    ['general',            l('General Notice', 'பொது அறிவிப்பு', 'සාමාන්‍ය නිවේදනය')],
    ['janaza',             t('nav_janaza')],
    ['jumma',              l('Jumma Reminder', 'ஜும்மா நினைவூட்டல்', 'ජුම්මා සිහිකැඳවීම')],
    ['ramadan',            l('Ramadan Program', 'ரமழான் நிகழ்ச்சி', 'රමළාන් වැඩසටහන')],
    ['madarsa',            l('Madarsa Notice', 'மதரஸா அறிவிப்பு', 'මද්‍රසා නිවේදනය')],
    ['development_appeal', l('Development Appeal', 'வளர்ச்சி நிதி வேண்டுகோள்', 'සංවර්ධන ආයාචනය')],
    ['payment_reminder',   l('Payment Reminder', 'கட்டண நினைவூட்டல்', 'ගෙවීම් සිහිකැඳවීම')],
    ['emergency',          l('Emergency Notice', 'அவசர அறிவிப்பு', 'හදිසි නිවේදනය')],
    ['volunteer',          l('Volunteer Request', 'தன்னார்வலர் வேண்டுகோள்', 'ස්වේච්ඡා ඉල්ලීම')],
  ]

  const audiences = [
    ['all_members',     t('nav_members')],
    ['selected_area',   l('Selected Area', 'தேர்ந்தெடுக்கப்பட்ட பகுதி', 'තෝරාගත් ප්‍රදේශය')],
    ['unpaid_members',  t('mem_unpaid')],
    ['donors',          l('Donors', 'நன்கொடையாளர்கள்', 'පරිත්‍යාගශීලීන්')],
    ['madarsa_parents', l('Madarsa Parents', 'மதரஸா பெற்றோர்கள்', 'මද්‍රසා දෙමාපියන්')],
    ['committee',       t('nav_board')],
    ['public',          l('Public', 'பொது', 'පොදු')],
  ]

  return (
    <div style={{ maxWidth: 1080 }}>
      <Link href="/announcements" style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>← {t('nav_announcements')}</Link>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 24px' }}>{l('Create Announcement', 'புதிய அறிவிப்பு', 'නව නිවේදනයක් සාදන්න')}</h1>

      <form action={createAnnouncement} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card title={l('Details', 'விவரங்கள்', 'විස්තර')}>
          <div style={grid2}>
            <Field label={`${l('Masjid', 'மஸ்ஜித்', 'මස්ජිදය')} *`}>
              <input type="hidden" name="masjid_id" value={activeMasjid?.id ?? mid ?? ''} />
              <div style={{ ...inp, background: '#f7f7f3', color: 'var(--color-text-secondary)', fontWeight: 600 }}>{activeMasjid?.name ?? '—'}</div>
            </Field>
            <Field label={`${l('Category', 'வகை', 'කාණ්ඩය')} *`}>
              <select name="category" required style={inp}>
                {categories.map(([v, lbl]) => <option key={v} value={v}>{lbl}</option>)}
              </select>
            </Field>
            <Field label={`${l('Audience', 'இலக்கு குழு', 'ඉලක්ක පිරිස')} *`}>
              <select name="audience" required style={inp}>
                {audiences.map(([v, lbl]) => <option key={v} value={v}>{lbl}</option>)}
              </select>
            </Field>
            <Field label={l('Priority', 'முன்னுரிமை', 'ප්‍රමුඛතාවය')}>
              <select name="priority" style={inp} defaultValue="normal">
                <option value="normal">{l('Normal', 'சாதாரண', 'සාමාන්‍ය')}</option>
                <option value="high">{l('High', 'உயர்', 'ඉහළ')}</option>
                <option value="urgent">{l('Urgent', 'அவசர', 'හදිසි')}</option>
              </select>
            </Field>
          </div>
          <Field label={`${l('Title', 'தலைப்பு', 'මාතෘකාව')} *`} style={{ marginTop: 8 }}>
            <input name="title" required style={inp} placeholder={l('Announcement title', 'அறிவிப்பு தலைப்பு', 'නිවේදන මාතෘකාව')} />
          </Field>
          <Field label={`${l('Body', 'விபரம்', 'විස්තරය')} *`} style={{ marginTop: 8 }}>
            <textarea name="body" required rows={6} style={{ ...inp, resize: 'vertical' }} placeholder={l('Write the announcement…', 'அறிவிப்பை எழுதவும்…', 'නිවේදනය ලියන්න…')} />
          </Field>
        </Card>

        <Card title={l('Scheduling', 'திட்டமிடல்', 'කාලසටහන් කිරීම')}>
          <div style={grid2}>
            <Field label={l('Publish At (optional)', 'வெளியிடும் நேரம் (விருப்பம்)', 'ප්‍රකාශන වේලාව (විකල්ප)')}>
              <input name="publish_at" type="datetime-local" style={inp} />
            </Field>
            <Field label={l('Expires At (optional)', 'முடியும் நேரம் (விருப்பம்)', 'අවසන් වේලාව (විකල්ප)')}>
              <input name="expires_at" type="datetime-local" style={inp} />
            </Field>
          </div>
          <div style={{ display: 'flex', gap: 20, marginTop: 14 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
              <input name="publish_now" type="checkbox" value="true" />
              {l('Publish immediately', 'உடனே வெளியிடு', 'වහාම ප්‍රකාශයට පත් කරන්න')}
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
              <input name="send_push" type="checkbox" value="true" defaultChecked />
              {l('Send push notification', 'அறிவிப்பு அனுப்பு', 'දැනුම්දීම යවන්න')}
            </label>
          </div>
        </Card>

        <Card title={l('Image (optional)', 'படம் (விருப்பம்)', 'පින්තූරය (විකල්ප)')}>
          <input name="image" type="file" accept="image/*" style={{ fontSize: 14 }} />
        </Card>

        <div style={{ display: 'flex', gap: 12 }}>
          <button type="submit" style={submitBtn}>{t('btn_save')}</button>
          <Link href="/announcements" style={cancelBtn}>{t('btn_cancel')}</Link>
        </div>
      </form>
    </div>
  )
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontWeight: 600, marginBottom: 16, fontSize: 14, color: 'var(--color-deep-teal)' }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>
    </div>
  )
}

function Field({ label, children, style }: { label: string; children: React.ReactNode; style?: React.CSSProperties }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, ...style }}>
      <label style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>{label}</label>
      {children}
    </div>
  )
}

const grid2: React.CSSProperties     = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }
const inp: React.CSSProperties       = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '12px 24px', fontSize: 15, textDecoration: 'none', display: 'inline-block' }
