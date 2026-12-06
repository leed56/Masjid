import { Stack } from 'expo-router'
import { LanguageProvider } from '@/lib/i18n/LanguageContext'

export default function RootLayout() {
  return (
    <LanguageProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </LanguageProvider>
  )
}
