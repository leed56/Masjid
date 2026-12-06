import { useState } from 'react'
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ActivityIndicator } from 'react-native'
import { router } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { claimMembers, setSelectedMemberId } from '@/lib/member'
import { savePushToken } from '@/lib/notifications'
import { colors } from '@masjidhub/config'

// Normalize a Sri Lankan number to E.164 (+94…) for Supabase phone auth.
function toE164(input: string): string | null {
  const digits = input.replace(/\D/g, '')
  if (digits.startsWith('94') && digits.length === 11) return '+' + digits
  if (digits.startsWith('0') && digits.length === 10) return '+94' + digits.slice(1)
  if (digits.length === 9) return '+94' + digits
  if (input.trim().startsWith('+') && digits.length >= 10) return '+' + digits
  return null
}

export default function LoginScreen() {
  const [step, setStep]     = useState<'phone' | 'otp'>('phone')
  const [phone, setPhone]   = useState('')
  const [e164, setE164]     = useState('')
  const [code, setCode]     = useState('')
  const [loading, setLoading] = useState(false)

  async function sendCode() {
    const formatted = toE164(phone)
    if (!formatted) { Alert.alert('Invalid number', 'Enter your phone number, e.g. 077 123 4567'); return }
    setLoading(true)
    const { error } = await supabase.auth.signInWithOtp({ phone: formatted })
    setLoading(false)
    if (error) { Alert.alert('Could not send code', error.message); return }
    setE164(formatted)
    setStep('otp')
  }

  async function verify() {
    if (code.length < 4) { Alert.alert('Enter the code', 'Type the code we sent you.'); return }
    setLoading(true)
    const { error } = await supabase.auth.verifyOtp({ phone: e164, token: code, type: 'sms' })
    if (error) { setLoading(false); Alert.alert('Invalid code', error.message); return }

    // Link this phone to matching member record(s)
    try {
      const members = await claimMembers()
      if (members.length === 0) {
        setLoading(false)
        await supabase.auth.signOut()
        Alert.alert(
          'Number not registered',
          'This phone number is not on file at any masjid. Please ask your masjid admin to register your number, then try again.'
        )
        setStep('phone'); setCode('')
        return
      }
      await setSelectedMemberId(members[0].id)
      savePushToken(members[0].masjid_id).catch(() => {})
      setLoading(false)
      router.replace('/(member)/home')
    } catch (e: any) {
      setLoading(false)
      Alert.alert('Something went wrong', e.message ?? 'Please try again.')
    }
  }

  return (
    <View style={s.container}>
      <Text style={s.appName}>MasjidHub LK</Text>
      <Text style={s.subtitle}>
        {step === 'phone' ? 'Sign in with your phone number' : `Enter the code sent to ${e164}`}
      </Text>

      {step === 'phone' ? (
        <>
          <TextInput
            style={s.input}
            placeholder="Phone number (e.g. 077 123 4567)"
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
            autoFocus
          />
          <TouchableOpacity style={s.button} onPress={sendCode} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.white} /> : <Text style={s.buttonText}>Send Code</Text>}
          </TouchableOpacity>
        </>
      ) : (
        <>
          <TextInput
            style={s.input}
            placeholder="6-digit code"
            value={code}
            onChangeText={setCode}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus
          />
          <TouchableOpacity style={s.button} onPress={verify} disabled={loading}>
            {loading ? <ActivityIndicator color={colors.white} /> : <Text style={s.buttonText}>Verify &amp; Sign In</Text>}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { setStep('phone'); setCode('') }} style={{ marginTop: 14 }}>
            <Text style={s.link}>← Change number</Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.lightCream, justifyContent: 'center', padding: 24 },
  appName:   { fontSize: 28, fontWeight: '700', color: colors.primaryGreen, marginBottom: 8 },
  subtitle:  { fontSize: 15, color: colors.neutralGray, marginBottom: 32 },
  input:     { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.neutralGrayLight, borderRadius: 10, padding: 14, fontSize: 18, marginBottom: 12, letterSpacing: 1 },
  button:    { backgroundColor: colors.primaryGreen, borderRadius: 10, padding: 16, alignItems: 'center', marginTop: 8 },
  buttonText:{ color: colors.white, fontSize: 16, fontWeight: '600' },
  link:      { color: colors.primaryGreen, fontSize: 14, textAlign: 'center' },
})
