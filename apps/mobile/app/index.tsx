import { useEffect, useState } from 'react'
import { Redirect } from 'expo-router'
import { View, ActivityIndicator } from 'react-native'
import { supabase } from '@/lib/supabase'
import { colors } from '@masjidhub/config'

export default function Root() {
  const [ready, setReady]       = useState(false)
  const [signedIn, setSignedIn] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSignedIn(!!data.session)
      setReady(true)
    })
  }, [])

  if (!ready) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', backgroundColor: colors.lightCream }}>
        <ActivityIndicator color={colors.primaryGreen} />
      </View>
    )
  }

  return <Redirect href={signedIn ? '/(member)/home' : '/(auth)/login'} />
}
