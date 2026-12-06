import { TouchableOpacity, Text, StyleSheet, ViewStyle } from 'react-native'
import { useLanguage } from '@/lib/i18n/LanguageContext'
import { mobileTranslations, MobileTranslationKey } from '@/lib/i18n/translations'

interface TBtnProps {
  tKey:      MobileTranslationKey
  onPress?:  () => void
  disabled?: boolean
  style?:    ViewStyle
  color?:    string
  textColor?: string
}

export function TBtn({ tKey, onPress, disabled, style, color = '#1a7a4a', textColor = 'white' }: TBtnProps) {
  const { t, isTamil } = useLanguage()
  const label   = t(tKey)
  const enLabel = mobileTranslations.en[tKey]

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled}
      style={[styles.btn, { backgroundColor: color, opacity: disabled ? 0.5 : 1 }, style]}
      activeOpacity={0.8}
    >
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
      {isTamil && label !== enLabel && (
        <Text style={[styles.subLabel, { color: textColor }]}>{enLabel}</Text>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  btn: {
    borderRadius: 10,
    paddingVertical: 13,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 20,
  },
  subLabel: {
    fontSize: 10,
    fontWeight: '400',
    opacity: 0.65,
    lineHeight: 14,
    marginTop: 1,
  },
})
