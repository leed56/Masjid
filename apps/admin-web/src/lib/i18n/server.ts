import { cookies } from 'next/headers'
import { translations, type Lang, type TranslationKey } from './translations'

export const LANG_COOKIE = 'masjidhub_lang'

export async function getServerLang(): Promise<Lang> {
  const cookieStore = await cookies()
  const raw = cookieStore.get(LANG_COOKIE)?.value
  if (raw === 'ta' || raw === 'si' || raw === 'en') return raw
  return 'en'
}

export async function getServerT() {
  const lang = await getServerLang()
  const dict = translations[lang] ?? translations.en
  const t = (key: TranslationKey): string => dict[key] ?? translations.en[key] ?? key
  return { lang, t, isTamil: lang === 'ta', isSinhala: lang === 'si' }
}
