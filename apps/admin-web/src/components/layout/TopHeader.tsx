'use client'

import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { LanguageSwitcher } from './LanguageSwitcher'
import { MasjidSwitcher } from './MasjidSwitcher'
import { useT } from '@/lib/i18n/LanguageContext'

type MasjidOpt = { id: string; name: string; parent_masjid_id: string | null }

export function TopHeader({ user, onMenuClick, masjids, activeId, isMulti }: {
  user: User; onMenuClick?: () => void
  masjids?: MasjidOpt[]; activeId?: string; isMulti?: boolean
}) {
  const router  = useRouter()
  const supabase = createClient()
  const t = useT()

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header style={{
      height: 56,
      background: 'white',
      borderBottom: '1px solid var(--color-neutral-light)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 16px',
      flexShrink: 0,
      gap: 12,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          className="admin-hamburger"
          onClick={onMenuClick}
          aria-label="Menu"
          style={{
            display: 'none',
            background: 'none',
            border: '1px solid var(--color-neutral-light)',
            borderRadius: 8,
            width: 36,
            height: 36,
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            fontSize: 18,
            lineHeight: 1,
            padding: 0,
          }}
        >
          ☰
        </button>
        <LanguageSwitcher />
        {isMulti && masjids && activeId && <MasjidSwitcher masjids={masjids} activeId={activeId} />}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <span className="admin-header-email" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
          {user.email}
        </span>
        <button
          onClick={handleSignOut}
          style={{
            background: 'none',
            border: '1px solid var(--color-neutral-light)',
            borderRadius: 6,
            padding: '5px 12px',
            fontSize: 13,
            cursor: 'pointer',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 1,
            lineHeight: 1.3,
          }}
        >
          <span>{t('btn_sign_out')}</span>
          {t('btn_sign_out') !== 'Sign out' && (
            <span style={{ fontSize: '0.65em', opacity: 0.55, fontWeight: 400 }}>Sign out</span>
          )}
        </button>
      </div>
    </header>
  )
}
