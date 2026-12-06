'use client'

import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { translations, Lang, TranslationKey } from './translations'

interface LanguageContextValue {
  lang:      Lang
  setLang:   (l: Lang) => void
  t:         (key: TranslationKey) => string
  l:         (en: string, ta: string, si: string) => string
  isTamil:   boolean
  isSinhala: boolean
}

const LanguageContext = createContext<LanguageContextValue>({
  lang:      'en',
  setLang:   () => {},
  t:         (key) => translations.en[key],
  l:         (en) => en,
  isTamil:   false,
  isSinhala: false,
})

const STORAGE_KEY = 'masjidhub_lang'

function writeLangCookie(l: Lang) {
  if (typeof document !== 'undefined') {
    document.cookie = `${STORAGE_KEY}=${l}; path=/; max-age=31536000; samesite=lax`
  }
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en')
  const router = useRouter()

  useEffect(() => {
    const cookieMatch = document.cookie.match(/(?:^|;\s*)masjidhub_lang=(en|ta|si)/)
    const stored = (cookieMatch?.[1] || localStorage.getItem(STORAGE_KEY)) as Lang | null
    if (stored && stored in translations) {
      setLangState(stored)
      writeLangCookie(stored)
    }
  }, [])

  function setLang(l: Lang) {
    setLangState(l)
    localStorage.setItem(STORAGE_KEY, l)
    writeLangCookie(l)
    router.refresh()
  }

  function t(key: TranslationKey): string {
    return translations[lang][key] ?? translations.en[key] ?? key
  }

  function l(en: string, ta: string, si: string): string {
    return lang === 'ta' ? ta : lang === 'si' ? si : en
  }

  return (
    <LanguageContext.Provider value={{ lang, setLang, t, l, isTamil: lang === 'ta', isSinhala: lang === 'si' }}>
      {children}
    </LanguageContext.Provider>
  )
}

export function useLanguage() {
  return useContext(LanguageContext)
}

export function useT() {
  return useContext(LanguageContext).t
}

export function useL() {
  return useContext(LanguageContext).l
}
