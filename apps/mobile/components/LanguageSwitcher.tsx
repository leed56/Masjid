import { View, Text, TouchableOpacity, StyleSheet } from 'react-native'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { MobileLang } from '@/lib/i18n/translations'

const LANGS: { code: MobileLang; label: string }[] = [
  { code: 'en', label: 'EN' },
  { code: 'ta', label: 'தமிழ்' },
]

export function LanguageSwitcher() {
  const { lang, setLang } = useLanguage()

  return (
    <View style={styles.container}>
      {LANGS.map(l => {
        const active = lang === l.code
        return (
          <TouchableOpacity
            key={l.code}
            onPress={() => setLang(l.code)}
            style={[styles.btn, active && styles.active]}
            activeOpacity={0.7}
          >
            <Text style={[styles.label, active && styles.activeLabel]}>{l.label}</Text>
          </TouchableOpacity>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    padding: 3,
    marginRight: 8,
  },
  btn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  active: {
    backgroundColor: 'white',
  },
  label: {
    fontSize: 12,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.8)',
  },
  activeLabel: {
    color: '#1e6b8a',
    fontWeight: '700',
  },
})
