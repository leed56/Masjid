'use client'

import { useLanguage } from '@/lib/i18n/LanguageContext'
import { Lang } from '@/lib/i18n/translations'

const LANGS: { code: Lang; label: string; sub?: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ்',   sub: 'Tamil' },
  { code: 'si', label: 'සිංහල',   sub: 'Sinhala' },
]

export function LanguageSwitcher() {
  const { lang, setLang } = useLanguage()

  return (
    <div style={{ display: 'flex', gap: 4, background: 'var(--color-neutral-light)', borderRadius: 8, padding: 3 }}>
      {LANGS.map(l => {
        const active = lang === l.code
        return (
          <button
            key={l.code}
            type="button"
            onClick={() => setLang(l.code)}
            title={l.label}
            style={{
              background:   active ? 'white' : 'transparent',
              color:        active ? 'var(--color-deep-teal)' : 'var(--color-text-secondary)',
              border:       'none',
              borderRadius: 6,
              padding:      '4px 10px',
              fontSize:     13,
              fontWeight:   active ? 700 : 500,
              cursor:       'pointer',
              boxShadow:    active ? '0 1px 3px rgba(0,0,0,0.12)' : 'none',
              transition:   'all 0.15s',
              display:      'flex',
              flexDirection: 'column',
              alignItems:   'center',
              gap:          0,
              lineHeight:   1.2,
            }}
          >
            <span style={{ fontSize: l.code === 'en' ? 12 : 13, fontWeight: active ? 700 : 500 }}>{l.label}</span>
            {l.sub && <span style={{ fontSize: 9, opacity: 0.6, letterSpacing: 0.5 }}>{l.sub}</span>}
          </button>
        )
      })}
    </div>
  )
}
