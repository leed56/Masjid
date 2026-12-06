import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { mobileTranslations, MobileLang, MobileTranslationKey } from './translations'

interface LangContextValue {
  lang:    MobileLang
  setLang: (l: MobileLang) => void
  t:       (key: MobileTranslationKey) => string
  isTamil: boolean
}

const LangContext = createContext<LangContextValue>({
  lang:    'en',
  setLang: () => {},
  t:       (key) => mobileTranslations.en[key],
  isTamil: false,
})

const STORAGE_KEY = '@masjidhub_lang'

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<MobileLang>('en')

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then(stored => {
      if (stored === 'ta' || stored === 'en') setLangState(stored)
    })
  }, [])

  function setLang(l: MobileLang) {
    setLangState(l)
    AsyncStorage.setItem(STORAGE_KEY, l)
  }

  function t(key: MobileTranslationKey): string {
    return mobileTranslations[lang][key] ?? mobileTranslations.en[key] ?? key
  }

  return (
    <LangContext.Provider value={{ lang, setLang, t, isTamil: lang === 'ta' }}>
      {children}
    </LangContext.Provider>
  )
}

export function useLanguage() { return useContext(LangContext) }
export function useT() { return useContext(LangContext).t }
