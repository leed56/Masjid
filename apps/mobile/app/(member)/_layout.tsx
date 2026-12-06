import { Tabs } from 'expo-router'
import { colors } from '@masjidhub/config'
import { useT } from '@/lib/i18n/LanguageContext'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'

export default function MemberTabLayout() {
  const t = useT()
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor:   colors.primaryGreen,
        tabBarInactiveTintColor: colors.neutralGray,
        tabBarStyle:             { backgroundColor: colors.white },
        headerStyle:             { backgroundColor: colors.primaryGreen },
        headerTintColor:         colors.white,
        headerTitleStyle:        { fontWeight: '700' },
        headerRight: () => <LanguageSwitcher />,
      }}
    >
      <Tabs.Screen name="home"          options={{ title: t('title_home'),     tabBarLabel: t('tab_home')     }} />
      <Tabs.Screen name="payments"      options={{ title: t('title_payments'), tabBarLabel: t('tab_payments') }} />
      <Tabs.Screen name="announcements" options={{ title: t('title_notices'),  tabBarLabel: t('tab_notices')  }} />
      <Tabs.Screen name="donate"        options={{ title: t('title_donate'),   tabBarLabel: t('tab_donate')   }} />
      <Tabs.Screen name="profile"       options={{ title: t('title_profile'),  tabBarLabel: t('tab_profile')  }} />
      <Tabs.Screen name="notices"       options={{ href: null }} />
    </Tabs>
  )
}
