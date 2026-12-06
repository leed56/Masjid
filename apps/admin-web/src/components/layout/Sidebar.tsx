'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState, useEffect } from 'react'
import {
  LayoutDashboard, Users, MapPin, HandCoins, Receipt, Coins, Gift, Wallet,
  FileText, TrendingDown, BarChart3, UserCog, CircleDollarSign, CalendarOff,
  UsersRound, Bell, Megaphone, Mail, Flower2, CalendarDays, MoonStar, BookOpen,
  Building2, History, Network, Settings, ShieldCheck, ChevronDown, ChevronRight,
  type LucideIcon,
} from 'lucide-react'
import { useT, useLanguage } from '@/lib/i18n/LanguageContext'
import { TranslationKey, translations } from '@/lib/i18n/translations'

type NavItem = { href: string; key: TranslationKey; Icon: LucideIcon }
type NavGroup = { id: string; en: string; ta: string; si: string; items: NavItem[] }

const NAV_GROUPS: NavGroup[] = [
  { id: 'overview', en: 'Overview', ta: 'மேலோட்டம்', si: 'සාරාංශය', items: [
    { href: '/dashboard', key: 'nav_dashboard', Icon: LayoutDashboard },
  ]},
  { id: 'members', en: 'Members', ta: 'உறுப்பினர்கள்', si: 'සාමාජිකයන්', items: [
    { href: '/members',       key: 'nav_members', Icon: Users },
    { href: '/settings/areas', key: 'nav_areas',  Icon: MapPin },
  ]},
  { id: 'finance', en: 'Finance', ta: 'நிதி', si: 'මූල්‍ය', items: [
    { href: '/payments',          key: 'nav_payments',    Icon: HandCoins },
    { href: '/slips',             key: 'nav_slips',       Icon: Receipt },
    { href: '/collections',       key: 'nav_collections', Icon: Coins },
    { href: '/donations/in-kind', key: 'nav_in_kind',     Icon: Gift },
    { href: '/funds',             key: 'nav_funds',       Icon: Wallet },
    { href: '/bills',             key: 'nav_bills',       Icon: FileText },
    { href: '/expenses',          key: 'nav_expenses',    Icon: TrendingDown },
    { href: '/reports',           key: 'nav_reports',     Icon: BarChart3 },
  ]},
  { id: 'team', en: 'Team', ta: 'ஊழியர்கள்', si: 'කාර්ය මණ්ඩලය', items: [
    { href: '/staff',       key: 'nav_staff',    Icon: UserCog },
    { href: '/salaries',    key: 'nav_salaries', Icon: CircleDollarSign },
    { href: '/staff/leave', key: 'nav_leave',    Icon: CalendarOff },
    { href: '/board',       key: 'nav_board',    Icon: UsersRound },
  ]},
  { id: 'community', en: 'Community', ta: 'சமூகம்', si: 'ප්‍රජාව', items: [
    { href: '/reminders',     key: 'nav_reminders',     Icon: Bell },
    { href: '/announcements', key: 'nav_announcements', Icon: Megaphone },
    { href: '/letters',       key: 'nav_letters',       Icon: Mail },
    { href: '/janaza',        key: 'nav_janaza',        Icon: Flower2 },
    { href: '/jumma',         key: 'nav_jumma',         Icon: CalendarDays },
    { href: '/ramadan',       key: 'nav_ramadan',       Icon: MoonStar },
    { href: '/madarsa',       key: 'nav_madarsa',       Icon: BookOpen },
  ]},
  { id: 'system', en: 'System', ta: 'அமைப்பு', si: 'පද්ධතිය', items: [
    { href: '/projects',          key: 'nav_projects', Icon: Building2 },
    { href: '/audit',             key: 'nav_audit',    Icon: History },
    { href: '/settings/branches', key: 'nav_branches', Icon: Network },
    { href: '/settings',          key: 'nav_settings', Icon: Settings },
  ]},
]

const ALL_HREFS = NAV_GROUPS.flatMap(g => g.items.map(i => i.href))
const STORE_KEY = 'mh_sidebar_collapsed'

export function Sidebar({ open = false, isSuperAdmin = false, masjidName, masjidLogo, onNavigate }: { open?: boolean; isSuperAdmin?: boolean; masjidName?: string; masjidLogo?: string; onNavigate?: () => void }) {
  const pathname = usePathname()
  const t        = useT()
  const { lang, isTamil } = useLanguage()
  const isNonEn = lang !== 'en'

  // Longest matching href wins (so /staff doesn't light up on /staff/leave)
  const activeHref = ALL_HREFS
    .filter(h => pathname === h || pathname.startsWith(h + '/'))
    .sort((a, b) => b.length - a.length)[0]
  const activeGroup = NAV_GROUPS.find(g => g.items.some(i => i.href === activeHref))?.id

  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORE_KEY)
      if (raw) setCollapsed(JSON.parse(raw))
    } catch {}
    setReady(true)
  }, [])

  const toggle = (id: string) => {
    setCollapsed(prev => {
      const next = { ...prev, [id]: !prev[id] }
      try { localStorage.setItem(STORE_KEY, JSON.stringify(next)) } catch {}
      return next
    })
  }

  return (
    <aside className={`admin-sidebar${open ? ' open' : ''}`} style={{
      width: 230,
      background: 'var(--color-deep-teal)',
      color: 'white',
      display: 'flex',
      flexDirection: 'column',
      flexShrink: 0,
    }}>
      {/* Masjid name + brand */}
      <div style={{ padding: '18px 16px 14px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {masjidLogo
            ? <img src={masjidLogo} alt="" style={{ width: 44, height: 44, objectFit: 'contain', borderRadius: '50%', background: '#fff', flexShrink: 0 }} />
            : <span style={{ fontSize: 22, flexShrink: 0 }}>🕌</span>}
          <div className="ta-name" style={{ fontSize: masjidName && masjidName.length > 22 ? 14 : 17, fontWeight: 700, color: 'white', lineHeight: 1.25 }}>
            {masjidName || 'MasjidHub LK'}
          </div>
        </div>
        <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)', marginTop: 4, fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase' }}>
          {masjidName ? 'MasjidHub LK' : (isTamil ? 'மஸ்ஜிது மேலாண்மை' : 'Masjid Management')}
        </div>
      </div>

      <nav style={{ flex: 1, padding: '6px 0', overflowY: 'auto' }}>
        {NAV_GROUPS.map(group => {
          // Active group is always expanded; respect the user's saved state otherwise
          const isOpen = group.id === activeGroup || !(ready && collapsed[group.id])
          return (
            <div key={group.id} style={{ marginBottom: 2 }}>
              <button
                onClick={() => toggle(group.id)}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: '11px 16px 5px', background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--color-gold)', fontSize: 10, fontWeight: 700, letterSpacing: 1,
                  textTransform: 'uppercase', fontFamily: 'inherit',
                }}
              >
                <span>{lang === 'ta' ? group.ta : lang === 'si' ? group.si : group.en}</span>
                {isOpen ? <ChevronDown size={13} style={{ opacity: 0.55 }} /> : <ChevronRight size={13} style={{ opacity: 0.55 }} />}
              </button>

              {isOpen && group.items.map(item => {
                const active  = item.href === activeHref
                const locLabel = t(item.key)
                const enLabel  = translations.en[item.key]
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onNavigate}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 11,
                      padding: '8px 16px',
                      color:      active ? 'white' : 'rgba(255,255,255,0.72)',
                      background: active ? 'rgba(255,255,255,0.13)' : 'transparent',
                      textDecoration: 'none',
                      borderLeft: active ? '3px solid var(--color-gold)' : '3px solid transparent',
                    }}
                  >
                    <item.Icon size={17} strokeWidth={2} style={{ flexShrink: 0, opacity: active ? 1 : 0.85 }} />
                    <span style={{ display: 'flex', flexDirection: 'column', gap: isNonEn ? 1 : 0, minWidth: 0 }}>
                      <span style={{ fontSize: isNonEn ? 13 : 13.5, fontWeight: active ? 700 : 400, lineHeight: 1.3 }}>
                        {locLabel}
                      </span>
                      {isNonEn && (
                        <span style={{ fontSize: 10, opacity: 0.5, fontWeight: 400, lineHeight: 1.1 }}>{enLabel}</span>
                      )}
                    </span>
                  </Link>
                )
              })}
            </div>
          )
        })}

        {/* Platform admin — super admins only */}
        {isSuperAdmin && (
          <Link
            href="/super-admin"
            onClick={onNavigate}
            style={{
              display: 'flex', alignItems: 'center', gap: 11, padding: '11px 16px', marginTop: 8,
              color: pathname.startsWith('/super-admin') ? 'white' : 'var(--color-gold)',
              background: pathname.startsWith('/super-admin') ? 'rgba(255,255,255,0.15)' : 'transparent',
              textDecoration: 'none',
              borderTop: '1px solid rgba(255,255,255,0.12)',
              borderLeft: pathname.startsWith('/super-admin') ? '3px solid var(--color-gold)' : '3px solid transparent',
            }}
          >
            <ShieldCheck size={17} strokeWidth={2} style={{ flexShrink: 0 }} />
            <span style={{ display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: 13.5, fontWeight: 700 }}>Platform Admin</span>
              <span style={{ fontSize: 10, opacity: 0.6 }}>All masjids · billing</span>
            </span>
          </Link>
        )}
      </nav>
    </aside>
  )
}
