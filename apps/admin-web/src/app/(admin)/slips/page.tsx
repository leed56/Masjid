import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { formatDate, formatLKR } from '@masjidhub/utils'

export default async function SlipsPage() {
  const supabase = await createClient()
  const [{ t, l }, mid] = await Promise.all([getServerT(), getActiveMasjidId()])

  const { data: pending } = await supabase
    .from('payments')
    .select('*, members(full_name, member_code, area), funds(name)')
    .eq('masjid_id', mid)
    .eq('status', 'pending')
    .not('slip_url', 'is', null)
    .order('created_at', { ascending: true })

  return (
    <div>
      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('dash_pending_review')}</div>
          <h1 className="prm-title">{t('nav_slips')}</h1>
        </div>
        <span style={{ background: '#fee2e2', color: '#991b1b', padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 700 }}>
          {pending?.length ?? 0} {t('rem_pending')}
        </span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {(pending ?? []).map(p => {
          const member = p.members as { full_name: string; member_code: string; area: string } | null
          const fund   = p.funds   as { name: string } | null
          return (
            <div key={p.id} className="dash-card" style={{ display: 'flex', gap: 20 }}>
              {/* Slip thumbnail */}
              <div style={{ width: 120, flexShrink: 0 }}>
                {p.slip_url ? (
                  <a href={p.slip_url} target="_blank" rel="noreferrer">
                    <img src={p.slip_url} alt="slip" style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--color-neutral-light)' }} />
                    <div style={{ fontSize: 11, color: 'var(--color-primary-green)', marginTop: 4, textAlign: 'center' }}>{l('View full ↗', 'முழுமையாகப் பார் ↗', 'සම්පූර්ණයෙන් බලන්න ↗')}</div>
                  </a>
                ) : (
                  <div style={{ width: 120, height: 90, background: 'var(--color-light-cream)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    {l('No image', 'படம் இல்லை', 'පින්තූරයක් නැත')}
                  </div>
                )}
              </div>

              {/* Details */}
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 15 }}>{member?.full_name}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{member?.member_code} · {member?.area}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-primary-green)' }}>{formatLKR(p.amount)}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{fund?.name}</div>
                  </div>
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginBottom: 12 }}>
                  {l('Submitted', 'சமர்ப்பிக்கப்பட்டது', 'ඉදිරිපත් කළේ')}: {formatDate(p.payment_date)}
                  {p.reference_no && <> · {l('Ref', 'குறிப்பு', 'යොමුව')}: <strong>{p.reference_no}</strong></>}
                  {p.notes && <> · {p.notes}</>}
                </div>
                <div style={{ display: 'flex', gap: 8 }}>
                  <Link
                    href={`/slips/${p.id}`}
                    style={{ background: 'var(--color-primary-green)', color: 'white', padding: '8px 20px', borderRadius: 8, textDecoration: 'none', fontSize: 13, fontWeight: 600 }}
                  >
                    {l('Review & Approve', 'மதிப்பாய்வு & அங்கீகரி', 'සමාලෝචනය කර අනුමත කරන්න')}
                  </Link>
                </div>
              </div>
            </div>
          )
        })}
        {!pending?.length && (
          <div style={{ background: 'white', borderRadius: 12, padding: 40, textAlign: 'center', color: 'var(--color-success)', fontWeight: 600, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
            {l('No pending slips — all caught up!', 'நிலுவை சீட்டுகள் எதுவும் இல்லை — அனைத்தும் முடிந்தது!', 'පොරොත්තු රිසිට්පත් නොමැත — සියල්ල අවසන්!')}
          </div>
        )}
      </div>
    </div>
  )
}
