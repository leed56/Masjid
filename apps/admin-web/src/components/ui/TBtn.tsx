'use client'

/**
 * Bilingual button.
 * Tamil mode: Tamil text (large) + English text (small, below).
 * English mode: renders as a normal button/link.
 */

import { useLanguage } from '@/lib/i18n/LanguageContext'
import { translations, TranslationKey } from '@/lib/i18n/translations'
import { CSSProperties } from 'react'

interface TBtnProps {
  tKey:      TranslationKey
  onClick?:  () => void
  href?:     string
  type?:     'button' | 'submit' | 'reset'
  disabled?: boolean
  style?:    CSSProperties
}

export function TBtn({ tKey, onClick, href, type = 'button', disabled, style }: TBtnProps) {
  const { t, isTamil } = useLanguage()

  const label    = t(tKey)
  const enLabel  = translations.en[tKey]

  const inner = isTamil ? (
    <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, lineHeight: 1.2 }}>
      <span>{label}</span>
      <span style={{ fontSize: '0.62em', opacity: 0.6, fontWeight: 400, letterSpacing: 0.2 }}>{enLabel}</span>
    </span>
  ) : (
    <span>{label}</span>
  )

  const base: CSSProperties = {
    cursor:          disabled ? 'not-allowed' : 'pointer',
    opacity:         disabled ? 0.5 : 1,
    display:         'inline-flex',
    alignItems:      'center',
    justifyContent:  'center',
    textDecoration:  'none',
    ...style,
  }

  if (href) {
    return <a href={href} style={base}>{inner}</a>
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} style={base}>
      {inner}
    </button>
  )
}
