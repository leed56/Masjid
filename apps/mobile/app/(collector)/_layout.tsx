import { Tabs } from 'expo-router'
import { colors } from '@masjidhub/config'
import { useT } from '@/lib/i18n/LanguageContext'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'

export default function CollectorLayout() {
  const t = useT()
  return (
    <Tabs screenOptions={{
      headerStyle:       { backgroundColor: colors.primaryGreen },
      headerTintColor:   'white',
      headerTitleStyle:  { fontWeight: '700' },
      tabBarActiveTintColor:   colors.primaryGreen,
      tabBarInactiveTintColor: '#9ca3af',
      headerRight: () => <LanguageSwitcher />,
    }}>
      <Tabs.Screen name="collect" options={{ title: t('title_collect'), tabBarLabel: t('tab_collect') }} />
      <Tabs.Screen name="today"   options={{ title: t('title_today'),   tabBarLabel: t('tab_today')   }} />
      <Tabs.Screen name="unpaid"  options={{ title: t('title_unpaid'),  tabBarLabel: t('tab_unpaid')  }} />
    </Tabs>
  )
}
