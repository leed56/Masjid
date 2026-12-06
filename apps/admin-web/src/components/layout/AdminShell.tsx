'use client'

import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { Sidebar } from './Sidebar'
import { TopHeader } from './TopHeader'
import { AICapture } from '@/components/ai/AICapture'
import { BillingBanner } from '@/components/billing/BillingBanner'
import type { BillingInfo } from '@/lib/billing'
import { LanguageProvider } from '@/lib/i18n/LanguageContext'

type MasjidOpt = { id: string; name: string; parent_masjid_id: string | null }

export function AdminShell({ user, isSuperAdmin = false, masjids, activeId, isMulti, masjidName, masjidLogo, billing, children }: {
  user: User; isSuperAdmin?: boolean
  masjids?: MasjidOpt[]; activeId?: string; isMulti?: boolean; masjidName?: string; masjidLogo?: string
  billing?: BillingInfo
  children: React.ReactNode
}) {
  const [drawerOpen, setDrawerOpen] = useState(false)

  return (
    <LanguageProvider>
      <div style={{ display: 'flex', minHeight: '100vh' }}>
        <Sidebar open={drawerOpen} isSuperAdmin={isSuperAdmin} masjidName={masjidName} masjidLogo={masjidLogo} onNavigate={() => setDrawerOpen(false)} />
        <div
          className={`admin-sidebar-backdrop${drawerOpen ? ' open' : ''}`}
          onClick={() => setDrawerOpen(false)}
        />
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
          <TopHeader user={user} onMenuClick={() => setDrawerOpen(v => !v)} masjids={masjids} activeId={activeId} isMulti={isMulti} />
          {billing && <BillingBanner billing={billing} />}
          <main className="admin-main" style={{ flex: 1, padding: 24, background: 'var(--color-light-cream)' }}>
            {children}
          </main>
        </div>
      </div>
      <AICapture />
    </LanguageProvider>
  )
}
