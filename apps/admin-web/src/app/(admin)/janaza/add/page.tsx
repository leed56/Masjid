import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { createJanazaAnnouncement } from '../../announcements/actions'
import { SRI_LANKA_DISTRICTS } from '@masjidhub/config'

export default async function AddJanazaPage() {
  const supabase = await createClient()
  const [{ data: masjids }, mid, { t, l }] = await Promise.all([
    getMyMasjids('id, name'),
    getActiveMasjidId(),
    getServerT(),
  ])
  const activeMasjid = (masjids ?? []).find(m => m.id === mid) ?? masjids?.[0]

  const defaultDateTime = new Date()
  defaultDateTime.setHours(defaultDateTime.getHours() + 3)
  const defaultJanazaTime = defaultDateTime.toISOString().slice(0, 16)

  return (
    <div style={{ maxWidth: 1040 }}>
      <Link href="/janaza" style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>← {t('nav_janaza')}</Link>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 4px' }}>{l('New Janaza Announcement', 'புதிய ஜனாஸா அறிவிப்பு', 'නව ජනාසා නිවේදනය')}</h1>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: 13, marginBottom: 24 }}>Inna lillahi wa inna ilayhi raji&apos;un</p>

      <form action={createJanazaAnnouncement} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Card title={l('Deceased Information', 'மறைந்தவர் விவரம்', 'අභාවප්‍රාප්ත වූ අයගේ විස්තර')}>
          <div style={grid2}>
            <Field label={`${l('Masjid', 'மஸ்ஜித்', 'මස්ජිදය')} *`}>
              <input type="hidden" name="masjid_id" value={activeMasjid?.id ?? mid ?? ''} />
              <div style={{ ...inp, background: '#f7f7f3', color: 'var(--color-text-secondary)', fontWeight: 600 }}>{activeMasjid?.name ?? '—'}</div>
            </Field>
            <Field label={`${l('Deceased Full Name', 'மறைந்தவரின் முழுப் பெயர்', 'සම්පූර්ණ නම')} *`}>
              <input name="deceased_name" required style={inp} />
            </Field>
            <Field label={t('mem_gender')}>
              <select name="gender" style={inp}>
                <option value="">—</option>
                <option value="male">{l('Male', 'ஆண்', 'පිරිමි')}</option>
                <option value="female">{l('Female', 'பெண்', 'ගැහැණු')}</option>
              </select>
            </Field>
            <Field label={l('Age (optional)', 'வயது (விருப்பம்)', 'වයස (විකල්ප)')}>
              <input name="age" type="number" min={0} max={150} style={inp} />
            </Field>
            <Field label={`${l('Area / Town', 'பகுதி / நகரம்', 'ප්‍රදේශය / නගරය')} *`}>
              <select name="area" required style={inp}>
                <option value="">{l('Select district…', 'மாவட்டத்தைத் தேர்ந்தெடு…', 'දිස්ත්‍රික්කය තෝරන්න…')}</option>
                {SRI_LANKA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
              </select>
            </Field>
            <Field label={l('Family Relation (optional)', 'குடும்ப உறவு (விருப்பம்)', 'පවුලේ සම්බන්ධතාවය (විකල්ප)')}>
              <input name="family_relation" style={inp} />
            </Field>
          </div>
        </Card>

        <Card title={l('Janaza Details', 'ஜனாஸா விவரங்கள்', 'ජනාසා විස්තර')}>
          <div style={grid2}>
            <Field label={`${l('Janaza Time', 'ஜனாஸா நேரம்', 'ජනාසා වේලාව')} *`}>
              <input name="janaza_time" type="datetime-local" required style={inp} defaultValue={defaultJanazaTime} />
            </Field>
            <Field label={`${l('Burial Place', 'அடக்கஸ்தலம்', 'භූමදාන ස්ථානය')} *`}>
              <input name="burial_place" required style={inp} />
            </Field>
            <Field label={l('Contact Person (optional)', 'தொடர்பு நபர் (விருப்பம்)', 'සම්බන්ධ කර ගත හැකි අය (විකල්ප)')}>
              <input name="contact_person" style={inp} />
            </Field>
            <Field label={l('Visibility', 'தெரிவுநிலை', 'දෘශ්‍යතාව')}>
              <select name="visibility" style={inp} defaultValue="all_members">
                <option value="all_members">{t('nav_members')}</option>
                <option value="committee_only">{t('nav_board')}</option>
                <option value="public">{l('Public', 'பொது', 'පොදු')}</option>
              </select>
            </Field>
          </div>
          <Field label={l('Additional Message (optional)', 'கூடுதல் செய்தி (விருப்பம்)', 'අමතර පණිවිඩය (විකල්ප)')} style={{ marginTop: 8 }}>
            <textarea name="message" rows={3} style={{ ...inp, resize: 'vertical' }} />
          </Field>
        </Card>

        <Card title={l('Notification Options', 'அறிவிப்பு விருப்பங்கள்', 'දැනුම්දීම් විකල්ප')}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer' }}>
              <input name="auto_approve" type="checkbox" value="true" defaultChecked />
              <div>
                <div style={{ fontWeight: 500 }}>{l('Approve immediately', 'உடனே அங்கீகரி', 'වහාම අනුමත කරන්න')}</div>
              </div>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 14, cursor: 'pointer' }}>
              <input name="send_push" type="checkbox" value="true" defaultChecked />
              <div>
                <div style={{ fontWeight: 500 }}>{l('Send push notification', 'அறிவிப்பு அனுப்பு', 'දැනුම්දීම යවන්න')}</div>
              </div>
            </label>
          </div>
        </Card>

        <div style={{ display: 'flex', gap: 12 }}>
          <button type="submit" style={submitBtn}>{t('btn_save')}</button>
          <Link href="/janaza" style={cancelBtn}>{t('btn_cancel')}</Link>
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
