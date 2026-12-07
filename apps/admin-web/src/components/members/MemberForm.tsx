'use client'

import { useTransition } from 'react'
import { SRI_LANKA_DISTRICTS } from '@masjidhub/config'
import { useLanguage } from '@/lib/i18n/LanguageContext'
export { WELFARE_CATEGORIES, type WelfareCategory } from './welfare-categories'
import { WELFARE_CATEGORIES } from './welfare-categories'

interface Area { id: string; name: string }

interface MemberFormProps {
  action: (formData: FormData) => Promise<void>
  masjids:  { id: string; name: string; default_monthly_fee: number }[]
  families: { id: string; family_name: string; area: string }[]
  areas:    Area[]
  defaultValues?: Record<string, unknown>
  nextCode?: string
}

export function MemberForm({ action, masjids, families, areas, defaultValues: dv, nextCode }: MemberFormProps) {
  const [pending, startTransition] = useTransition()
  const { lang, t, l } = useLanguage()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 1080 }}>

      <Section title={l('Masjid & Identity', 'மஸ்ஜித் & அடையாளம்', 'මස්ජිදය සහ හඳුනාගැනීම')}>
        <div style={grid2}>
          <Field label={l('Masjid', 'மஸ்ஜித்', 'මස්ජිදය')} name="masjid_id">
            <input type="hidden" name="masjid_id" value={(dv?.masjid_id as string) ?? masjids[0]?.id ?? ''} />
            <div style={{ ...inp, background: '#f7f7f3', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              {masjids.find(m => m.id === ((dv?.masjid_id as string) ?? masjids[0]?.id))?.name ?? masjids[0]?.name ?? '—'}
            </div>
          </Field>
          <Field label={t('mem_member_code')} name="member_code" required>
            <input name="member_code" required style={inp} defaultValue={(dv?.member_code as string) || nextCode || ''} placeholder="e.g. M-0001" />
          </Field>
          <Field label={t('mem_full_name')} name="full_name" required>
            <input name="full_name" required style={inp} defaultValue={dv?.full_name as string ?? ''} />
          </Field>
          <Field label={t('mem_gender')} name="gender">
            <select name="gender" style={inp} defaultValue={dv?.gender as string ?? ''}>
              <option value="">—</option>
              <option value="male">{l('Male', 'ஆண்', 'පිරිමි')}</option>
              <option value="female">{l('Female', 'பெண்', 'ගැහැණු')}</option>
            </select>
          </Field>
          <Field label={l('NIC', 'தேசிய அடையாள அட்டை (NIC)', 'ජාතික හැඳුනුම්පත (NIC)')} name="nic">
            <input name="nic" style={inp} defaultValue={dv?.nic as string ?? ''} />
          </Field>
          <Field label={l('Occupation', 'தொழில்', 'රැකියාව')} name="occupation">
            <input name="occupation" style={inp} defaultValue={dv?.occupation as string ?? ''} />
          </Field>
        </div>
      </Section>

      {/* ── Location — the key section ── */}
      <Section title={t('mem_location')}>
        <div style={{ marginBottom: 12, padding: 10, background: '#f0fdf4', borderRadius: 8, fontSize: 12, color: '#166534' }}>
          📍 {l(
            'This helps the masjid board identify and group members by where they live.',
            'உறுப்பினர்கள் வசிக்கும் பகுதியின் அடிப்படையில் அவர்களை அடையாளம் காணவும் குழுப்படுத்தவும் இது உதவுகிறது.',
            'සාමාජිකයන් පදිංචි ප්‍රදේශ අනුව හඳුනා ගැනීමට සහ කණ්ඩායම් කිරීමට මෙය උපකාරී වේ.'
          )}
        </div>
        <div style={grid2}>
          {/* Area dropdown — masjid's own defined areas */}
          <Field label={t('mem_area')} name="area_id" required>
            {areas.length > 0 ? (
              <select name="area_id" required style={inp} defaultValue={dv?.area_id as string ?? ''}>
                <option value="">{l('Select area…', 'பகுதியைத் தேர்ந்தெடு…', 'ප්‍රදේශය තෝරන්න…')}</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            ) : (
              <div>
                <select name="area_id" style={inp} disabled>
                  <option>{t('mem_no_areas_hint')}</option>
                </select>
                <p style={{ fontSize: 11, color: '#d97706', marginTop: 4 }}>
                  <a href="/settings/areas" style={{ color: '#d97706', fontWeight: 600 }}>{t('mem_set_up_areas')} →</a>
                </p>
              </div>
            )}
          </Field>

          {/* House / Unit number */}
          <Field label={l('House / Unit / Flat No.', 'வீடு / அடுக்குமாடி எண்', 'නිවස / ඒකක අංකය')} name="house_no">
            <input name="house_no" style={inp}
              defaultValue={dv?.house_no as string ?? ''}
              placeholder={l('e.g. 12 / Unit 3B / Flat 201', 'உ.ம்: 12 / Unit 3B', 'උදා: 12 / Unit 3B')} />
          </Field>

          {/* Building — for apartments */}
          <Field label={l('Building / Apartment Name', 'கட்டிடம் / அடுக்குமாடி பெயர்', 'ගොඩනැගිල්ල / මහල් නිවාස නම')} name="building_name">
            <input name="building_name" style={inp}
              defaultValue={dv?.building_name as string ?? ''}
              placeholder={l('e.g. Sunrise Towers (leave blank if house)', 'உ.ம்: Sunrise Towers (வீடாக இருந்தால் காலியாக விடவும்)', 'උදා: Sunrise Towers (නිවසක් නම් හිස්ව තබන්න)')} />
          </Field>

          {/* Floor — for apartments */}
          <Field label={l('Floor', 'மாடி', 'මහල')} name="floor_no">
            <input name="floor_no" style={inp}
              defaultValue={dv?.floor_no as string ?? ''}
              placeholder={l('e.g. 2nd Floor / Ground Floor', 'உ.ம்: 2வது மாடி / தரைத்தளம்', 'උදා: 2වන මහල / බිම් මහල')} />
          </Field>

          {/* Full street address */}
          <Field label={l('Street Address', 'வீதி முகவரி', 'වීථි ලිපිනය')} name="address" style={{ gridColumn: '1 / -1' }}>
            <input name="address" style={inp}
              defaultValue={dv?.address as string ?? ''}
              placeholder={l('Full street address (auto-fills on letter/receipt)', 'முழு முகவரி (கடிதம்/ரசீதில் தானாக நிரப்பப்படும்)', 'සම්පූර්ණ ලිපිනය (ලිපි/රිසිට්පත්වල ස්වයංක්‍රීයව පිරේ)')} />
          </Field>

          {/* Landmark */}
          <Field label={l('Landmark / Directions', 'அடையாளம் / வழிகாட்டி', 'සලකුණු / මග පෙන්වීම්')} name="landmark">
            <input name="landmark" style={inp}
              defaultValue={dv?.landmark as string ?? ''}
              placeholder={l('e.g. Near the blue gate / Opposite mosque', 'உ.ம்: நீல வாசல் அருகில் / மஸ்ஜிதுக்கு எதிரில்', 'උදා: නිල් ගේට්ටුව අසල / මස්ජිදය ඉදිරිපිට')} />
          </Field>

          <Field label={l('District', 'மாவட்டம்', 'දිස්ත්‍රික්කය')} name="district">
            <select name="district" style={inp} defaultValue={dv?.district as string ?? ''}>
              <option value="">—</option>
              {SRI_LANKA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
        </div>
      </Section>

      <Section title={l('Contact', 'தொடர்பு', 'සම්බන්ධතා')}>
        <div style={grid2}>
          <Field label={t('mem_phone')} name="phone">
            <input name="phone" type="tel" style={inp} defaultValue={dv?.phone as string ?? ''} placeholder="+94 77 xxx xxxx" />
          </Field>
          <Field label="WhatsApp" name="whatsapp">
            <input name="whatsapp" type="tel" style={inp} defaultValue={dv?.whatsapp as string ?? ''} />
          </Field>
          <Field label={l('Email', 'மின்னஞ்சல்', 'විද්‍යුත් තැපෑල')} name="email">
            <input name="email" type="email" style={inp} defaultValue={dv?.email as string ?? ''} />
          </Field>
        </div>
      </Section>

      <Section title={t('mem_families')}>
        <div style={grid2}>
          <Field label={l('Family', 'குடும்பம்', 'පවුල')} name="family_id">
            <select name="family_id" style={inp} defaultValue={dv?.family_id as string ?? ''}>
              <option value="">{l('None / Individual', 'இல்லை / தனிநபர்', 'නැත / තනි පුද්ගලයා')}</option>
              {families.map(f => <option key={f.id} value={f.id}>{f.family_name} — {f.area}</option>)}
            </select>
          </Field>
          <Field label={l('Family Members Count', 'குடும்ப உறுப்பினர்கள் எண்ணிக்கை', 'පවුලේ සාමාජිකයන් ගණන')} name="family_members_count">
            <input name="family_members_count" type="number" min={1} style={inp} defaultValue={dv?.family_members_count as number ?? ''} />
          </Field>
        </div>
      </Section>

      <Section title={l('Fee & Status', 'கட்டணம் & நிலை', 'ගාස්තුව සහ තත්වය')}>
        <div style={grid2}>
          <Field label={t('mem_fee')} name="monthly_fee_amount" required>
            <input name="monthly_fee_amount" type="number" min={0} step="any" required style={inp} defaultValue={dv?.monthly_fee_amount as number ?? 500} />
          </Field>
          <Field label={l('Fee Category', 'கட்டண வகை', 'ගාස්තු කාණ්ඩය')} name="fee_category" required>
            <select name="fee_category" required style={inp} defaultValue={dv?.fee_category as string ?? 'standard'}>
              <option value="standard">{l('Standard', 'சாதாரண', 'සාමාන්‍ය')}</option>
              <option value="reduced">{l('Reduced', 'குறைக்கப்பட்ட', 'අඩු කළ')}</option>
              <option value="exempted">{t('status_exempted')}</option>
              <option value="sponsored">{l('Sponsored', 'அனுசரணை', 'අනුග්‍රහය ලැබූ')}</option>
            </select>
          </Field>
          <Field label={t('mem_status')} name="status" required>
            <select name="status" required style={inp} defaultValue={dv?.status as string ?? 'active'}>
              <option value="active">{t('status_active')}</option>
              <option value="inactive">{t('status_inactive')}</option>
              <option value="moved">{t('status_moved')}</option>
              <option value="deceased">{t('status_deceased')}</option>
              <option value="exempted">{t('status_exempted')}</option>
            </select>
          </Field>
          <Field label={t('mem_registered')} name="registered_date" required>
            <input name="registered_date" type="date" required style={inp}
              defaultValue={dv?.registered_date as string ?? new Date().toISOString().split('T')[0]} />
          </Field>
        </div>
      </Section>

      <Section title={t('mem_welfare_support')}>
        <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 14, marginTop: 0 }}>
          {l(
            'Select all that apply. These help the masjid board identify members who may need priority assistance, home visits, or welfare support.',
            'பொருத்தமான அனைத்தையும் தேர்ந்தெடுக்கவும். முன்னுரிமை உதவி, வீட்டு விஜயம் அல்லது நலன்புரி உதவி தேவைப்படும் உறுப்பினர்களை அடையாளம் காண இது உதவும்.',
            'අදාළ සියල්ල තෝරන්න. ප්‍රමුඛතා සහාය, නිවෙස් සංචාර හෝ සුභසාධන සහාය අවශ්‍ය සාමාජිකයන් හඳුනා ගැනීමට මෙය උපකාරී වේ.'
          )}
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {WELFARE_CATEGORIES.map(cat => {
            const checked = ((dv?.welfare_categories ?? []) as string[]).includes(cat.value)
            const catLabel = lang === 'ta' ? cat.labelTa : lang === 'si' ? cat.labelSi : cat.label
            const catDesc  = lang === 'ta' ? cat.descriptionTa : lang === 'si' ? cat.descriptionSi : cat.description
            return (
              <label key={cat.value} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', background: '#f9fafb', borderRadius: 10, padding: '12px 14px', border: '1px solid var(--color-neutral-light)' }}>
                <input type="checkbox" name="welfare_categories" value={cat.value} defaultChecked={checked}
                  style={{ marginTop: 2, accentColor: 'var(--color-primary-green)', width: 16, height: 16, flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13, color: cat.color }}>{cat.icon} {catLabel}</div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>{catDesc}</div>
                </div>
              </label>
            )
          })}
        </div>
      </Section>

      <Section title={l('Notes', 'குறிப்புகள்', 'සටහන්')}>
        <textarea name="notes" style={{ ...inp, height: 80, resize: 'vertical' }}
          defaultValue={dv?.notes as string ?? ''}
          placeholder={l('Optional notes about this member', 'இந்த உறுப்பினரைப் பற்றிய விருப்பக் குறிப்புகள்', 'මෙම සාමාජිකයා පිළිබඳ විකල්ප සටහන්')} />
      </Section>

      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <button type="submit" disabled={pending} style={submitBtn}>
          {pending ? t('gen_saving') : t('btn_save')}
        </button>
        <a href="/members" style={cancelBtn}>{t('btn_cancel')}</a>
      </div>
    </form>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 20, marginBottom: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontWeight: 600, marginBottom: 16, fontSize: 14, color: 'var(--color-deep-teal)' }}>{title}</div>
      {children}
    </div>
  )
}
function Field({ label, name, required, children, style }: {
  label: string; name: string; required?: boolean; children: React.ReactNode; style?: React.CSSProperties
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, ...style }}>
      <label htmlFor={name} style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>
        {label}{required && <span style={{ color: 'var(--color-danger)' }}> *</span>}
      </label>
      {children}
    </div>
  )
}

const grid2: React.CSSProperties    = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }
const inp: React.CSSProperties      = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white', outline: 'none' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '12px 24px', fontSize: 15, textDecoration: 'none', display: 'inline-block' }
