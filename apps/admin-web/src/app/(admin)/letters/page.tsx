import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'

const LETTER_TYPES = [
  {
    id:    'recommendation',
    title: 'Recommendation Letter',
    desc:  'General character/recommendation letter for a registered member',
    icon:  '📜',
    href:  '/letters/recommendation',
  },
  {
    id:    'membership',
    title: 'Membership Attestation',
    desc:  'Confirms the person is a registered member of this masjid',
    icon:  '🏷️',
    href:  '/letters/membership',
  },
  {
    id:    'residence',
    title: 'Residence Confirmation',
    desc:  'Confirms the member resides within the masjid area/community',
    icon:  '🏠',
    href:  '/letters/residence',
  },
  {
    id:    'donation_receipt',
    title: 'Donation Receipt Letter',
    desc:  'Official acknowledgement letter for a project donation',
    icon:  '🧾',
    href:  '/letters/donation',
  },
]

export default async function LettersPage() {
  const supabase = await createClient()
  const [{ t, l }, masjidId] = await Promise.all([getServerT(), getActiveMasjidId()])
  const { data: masjid } = masjidId
    ? await supabase.from('masjids').select('name, logo_url, letterhead_url, profile_complete').eq('id', masjidId).maybeSingle()
    : { data: null }

  const missingProfile = !masjid?.logo_url || !masjid?.letterhead_url
  const letterTypes = [
    {
      id:    'recommendation',
      title: l('Recommendation Letter', 'பரிந்துரைக் கடிதம்', 'නිර්දේශ ලිපිය'),
      desc:  l('General character/recommendation letter for a registered member', 'பதிவு செய்யப்பட்ட உறுப்பினருக்கான பொதுப் பரிந்துரைக் கடிதம்', 'ලියාපදිංචි සාමාජිකයෙකු සඳහා සාමාන්‍ය නිර්දේශ ලිපිය'),
      icon:  '📜',
      href:  '/letters/recommendation',
    },
    {
      id:    'membership',
      title: l('Membership Attestation', 'உறுப்பினர் சான்றிதழ்', 'සාමාජිකත්ව සහතිකය'),
      desc:  l('Confirms the person is a registered member of this masjid', 'இவர் இந்த மஸ்ஜிதின் பதிவு செய்யப்பட்ட உறுப்பினர் என்பதை உறுதிப்படுத்துகிறது', 'මෙම පුද්ගලයා මෙම මස්ජිදයේ ලියාපදිංචි සාමාජිකයෙකු බව තහවුරු කරයි'),
      icon:  '🏷️',
      href:  '/letters/membership',
    },
    {
      id:    'residence',
      title: l('Residence Confirmation', 'வசிப்பிட உறுதிப்படுத்தல்', 'පදිංචි තහවුරු කිරීම'),
      desc:  l('Confirms the member resides within the masjid area/community', 'உறுப்பினர் மஸ்ஜித் பகுதியில் வசிக்கிறார் என்பதை உறுதிப்படுத்துகிறது', 'සාමාජිකයා මස්ජිද ප්‍රදේශයේ පදිංචිව සිටින බව තහවුරු කරයි'),
      icon:  '🏠',
      href:  '/letters/residence',
    },
    {
      id:    'donation_receipt',
      title: l('Donation Receipt Letter', 'நன்கொடை ரசீது கடிதம்', 'පරිත්‍යාග රිසිට් ලිපිය'),
      desc:  l('Official acknowledgement letter for a project donation', 'திட்ட நன்கொடைக்கான உத்தியோகபூர்வ ஒப்புகைக் கடிதம்', 'ව්‍යාපෘති පරිත්‍යාගයක් සඳහා නිල ලදුපත් ලිපිය'),
      icon:  '🧾',
      href:  '/letters/donation',
    },
  ]

  return (
    <div>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 6 }}>{t('nav_letters')}</h1>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: 14, marginBottom: 24 }}>
        {l('AI-generated official letters on your masjid letterhead', 'உங்கள் மஸ்ஜித் லெட்டர்ஹெட்டில் AI மூலம் உருவாக்கப்படும் உத்தியோகபூர்வ கடிதங்கள்', 'ඔබේ මස්ජිදයේ ලිපි ශීර්ෂය මත AI මඟින් සකස් කරන නිල ලිපි')}
      </p>

      {missingProfile && (
        <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 10, padding: 14, marginBottom: 20, fontSize: 13, color: '#92400e' }}>
          ⚠ {l('Your masjid logo or letterhead is not uploaded yet. Letters will use a plain header.', 'உங்கள் மஸ்ஜித் சின்னம் அல்லது லெட்டர்ஹெட் இன்னும் பதிவேற்றப்படவில்லை.', 'ඔබේ මස්ජිද ලාංඡනය හෝ ලිපි ශීර්ෂය තවම උඩුගත කර නොමැත.')}{' '}
          <Link href="/settings" style={{ color: '#92400e', fontWeight: 700 }}>{l('Upload now →', 'இப்போது பதிவேற்று →', 'දැන් උඩුගත කරන්න →')}</Link>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px,1fr))', gap: 16 }}>
        {letterTypes.map(lt => (
          <Link key={lt.id} href={lt.href}
            style={{ background: 'white', borderRadius: 14, padding: 24, textDecoration: 'none', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', display: 'flex', flexDirection: 'column', gap: 10, transition: 'box-shadow 0.15s', border: '1px solid var(--color-neutral-light)' }}>
            <span style={{ fontSize: 32 }}>{lt.icon}</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: '#111', marginBottom: 4 }}>{lt.title}</div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{lt.desc}</div>
            </div>
            <div style={{ color: 'var(--color-primary-green)', fontSize: 13, fontWeight: 600, marginTop: 'auto' }}>{l('Generate →', 'உருவாக்கு →', 'සකස් කරන්න →')}</div>
          </Link>
        ))}
      </div>
    </div>
  )
}
