import { useCallback, useState } from 'react'
import { View, Text, TextInput, ScrollView, StyleSheet, TouchableOpacity, Alert, ActivityIndicator } from 'react-native'
import { router, useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { getActiveMember, type MemberRecord } from '@/lib/member'
import { colors } from '@masjidhub/config'

interface Masjid {
  name: string; address: string | null; phone: string | null;
  bank_name: string | null; bank_branch: string | null;
  bank_account_name: string | null; bank_account_number: string | null;
}

export default function ProfileScreen() {
  const [member, setMember] = useState<MemberRecord | null>(null)
  const [masjid, setMasjid] = useState<Masjid | null>(null)
  const [phone, setPhone]   = useState('')
  const [email, setEmail]   = useState('')
  const [whatsapp, setWhatsapp] = useState('')
  const [address, setAddress]   = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving]   = useState(false)

  async function load() {
    const m = await getActiveMember()
    setMember(m)
    if (m) {
      setPhone(m.phone ?? ''); setEmail(m.email ?? ''); setWhatsapp(m.whatsapp ?? ''); setAddress(m.address ?? '')
      const { data } = await supabase.from('masjids')
        .select('name, address, phone, bank_name, bank_branch, bank_account_name, bank_account_number')
        .eq('id', m.masjid_id).maybeSingle()
      setMasjid(data as any)
    }
    setLoading(false)
  }

  useFocusEffect(useCallback(() => { load() }, []))

  async function save() {
    if (!member) return
    setSaving(true)
    const { error } = await supabase.rpc('update_my_profile', {
      p_member_id: member.id, p_phone: phone, p_email: email, p_whatsapp: whatsapp, p_address: address,
    })
    setSaving(false)
    if (error) Alert.alert('Could not save', error.message)
    else Alert.alert('Saved', 'Your details have been updated.')
  }

  async function signOut() {
    await supabase.auth.signOut()
    router.replace('/(auth)/login')
  }

  if (loading) return <View style={s.center}><ActivityIndicator color={colors.primaryGreen} /></View>

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 16 }}>
      <View style={s.card}>
        <Text style={s.name}>{member?.full_name}</Text>
        <Text style={s.sub}>Member #{member?.member_code}</Text>
      </View>

      <Text style={s.section}>My Contact Details</Text>
      <View style={s.card}>
        <Field label="Phone" value={phone} onChange={setPhone} keyboard="phone-pad" />
        <Field label="WhatsApp" value={whatsapp} onChange={setWhatsapp} keyboard="phone-pad" />
        <Field label="Email" value={email} onChange={setEmail} keyboard="email-address" />
        <Field label="Address" value={address} onChange={setAddress} multiline />
        <TouchableOpacity style={s.saveBtn} onPress={save} disabled={saving}>
          {saving ? <ActivityIndicator color={colors.white} /> : <Text style={s.saveText}>Save Changes</Text>}
        </TouchableOpacity>
      </View>

      {masjid && (
        <>
          <Text style={s.section}>Masjid</Text>
          <View style={s.card}>
            <Text style={s.masjidName}>{masjid.name}</Text>
            {masjid.address && <Text style={s.info}>📍 {masjid.address}</Text>}
            {masjid.phone && <Text style={s.info}>📞 {masjid.phone}</Text>}
            {masjid.bank_name && (
              <View style={s.bankBox}>
                <Text style={s.bankTitle}>Bank Details</Text>
                <Text style={s.info}>{masjid.bank_name}{masjid.bank_branch ? ` — ${masjid.bank_branch}` : ''}</Text>
                {masjid.bank_account_name && <Text style={s.info}>{masjid.bank_account_name}</Text>}
                {masjid.bank_account_number && <Text style={s.acct}>{masjid.bank_account_number}</Text>}
              </View>
            )}
          </View>
        </>
      )}

      <TouchableOpacity style={s.signOut} onPress={signOut}>
        <Text style={s.signOutText}>Sign Out</Text>
      </TouchableOpacity>
    </ScrollView>
  )
}

function Field({ label, value, onChange, keyboard, multiline }: {
  label: string; value: string; onChange: (v: string) => void; keyboard?: any; multiline?: boolean
}) {
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput
        style={[s.input, multiline && { height: 64, textAlignVertical: 'top' }]}
        value={value} onChangeText={onChange} keyboardType={keyboard} multiline={multiline}
        autoCapitalize={keyboard === 'email-address' ? 'none' : 'sentences'}
      />
    </View>
  )
}

const s = StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.lightCream },
  center:     { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.lightCream },
  card:       { backgroundColor: colors.white, borderRadius: 12, padding: 16, marginBottom: 14 },
  name:       { fontSize: 20, fontWeight: '700', color: colors.textPrimary },
  sub:        { fontSize: 13, color: colors.neutralGray, marginTop: 2 },
  section:    { fontSize: 13, fontWeight: '700', color: colors.neutralGray, marginBottom: 8, marginTop: 4 },
  fieldLabel: { fontSize: 12, fontWeight: '600', color: colors.neutralGray, marginBottom: 4 },
  input:      { borderWidth: 1, borderColor: colors.neutralGrayLight, borderRadius: 8, padding: 10, fontSize: 14, backgroundColor: colors.white },
  saveBtn:    { backgroundColor: colors.primaryGreen, borderRadius: 8, padding: 12, alignItems: 'center', marginTop: 4 },
  saveText:   { color: colors.white, fontWeight: '700', fontSize: 14 },
  masjidName: { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 6 },
  info:       { fontSize: 13, color: colors.neutralGray, marginTop: 3 },
  bankBox:    { marginTop: 10, padding: 12, backgroundColor: colors.lightCream, borderRadius: 8 },
  bankTitle:  { fontSize: 12, fontWeight: '700', color: colors.deepTeal, marginBottom: 4 },
  acct:       { fontSize: 16, fontWeight: '800', color: colors.textPrimary, marginTop: 2, letterSpacing: 1 },
  signOut:    { borderWidth: 1, borderColor: colors.dangerRed, borderRadius: 8, padding: 13, alignItems: 'center', marginTop: 8, marginBottom: 24 },
  signOutText:{ color: colors.dangerRed, fontWeight: '700', fontSize: 14 },
})
