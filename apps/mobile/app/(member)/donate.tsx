import { useCallback, useState } from 'react'
import { View, Text, ScrollView, StyleSheet, ActivityIndicator } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { getActiveMember } from '@/lib/member'
import { formatLKR } from '@masjidhub/utils'
import { colors } from '@masjidhub/config'

interface Fund { id: string; name: string; type: string }
interface Masjid { name: string; bank_name: string | null; bank_branch: string | null; bank_account_name: string | null; bank_account_number: string | null }

export default function DonateScreen() {
  const [funds, setFunds]   = useState<Fund[]>([])
  const [masjid, setMasjid] = useState<Masjid | null>(null)
  const [loading, setLoading] = useState(true)

  async function load() {
    const m = await getActiveMember()
    if (m) {
      const [{ data: f }, { data: mj }] = await Promise.all([
        supabase.from('funds').select('id, name, type').eq('masjid_id', m.masjid_id).eq('status', 'active').eq('visibility', 'public'),
        supabase.from('masjids').select('name, bank_name, bank_branch, bank_account_name, bank_account_number').eq('id', m.masjid_id).maybeSingle(),
      ])
      setFunds((f ?? []) as Fund[])
      setMasjid(mj as any)
    }
    setLoading(false)
  }

  useFocusEffect(useCallback(() => { load() }, []))

  if (loading) return <View style={s.center}><ActivityIndicator color={colors.primaryGreen} /></View>

  return (
    <ScrollView style={s.container} contentContainerStyle={{ padding: 16 }}>
      <View style={s.banner}>
        <Text style={s.bannerTitle}>💚 Support your masjid</Text>
        <Text style={s.bannerSub}>Online payment is coming soon. For now you can give via bank transfer or at the masjid counter.</Text>
      </View>

      {masjid?.bank_name && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Bank Transfer</Text>
          <Text style={s.info}>{masjid.bank_name}{masjid.bank_branch ? ` — ${masjid.bank_branch}` : ''}</Text>
          {masjid.bank_account_name && <Text style={s.info}>{masjid.bank_account_name}</Text>}
          {masjid.bank_account_number && <Text style={s.acct}>{masjid.bank_account_number}</Text>}
          <Text style={s.note}>Please mention your member number in the reference.</Text>
        </View>
      )}

      <Text style={s.section}>Funds you can contribute to</Text>
      {funds.length === 0 && <Text style={s.empty}>No public funds listed.</Text>}
      {funds.map(f => (
        <View key={f.id} style={s.fundRow}>
          <Text style={s.fundName}>{f.name}</Text>
          <Text style={s.fundType}>{f.type.replace(/_/g, ' ')}</Text>
        </View>
      ))}

      <View style={[s.cta, { opacity: 0.5 }]}>
        <Text style={s.ctaText}>Pay Online (coming soon)</Text>
      </View>
    </ScrollView>
  )
}

const s = StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.lightCream },
  center:     { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.lightCream },
  banner:     { backgroundColor: '#ecfdf5', borderRadius: 12, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: '#a7f3d0' },
  bannerTitle:{ fontSize: 16, fontWeight: '700', color: '#065f46' },
  bannerSub:  { fontSize: 13, color: '#047857', marginTop: 4, lineHeight: 19 },
  card:       { backgroundColor: colors.white, borderRadius: 12, padding: 16, marginBottom: 16 },
  cardTitle:  { fontSize: 14, fontWeight: '700', color: colors.deepTeal, marginBottom: 8 },
  info:       { fontSize: 14, color: colors.textPrimary, marginTop: 3 },
  acct:       { fontSize: 18, fontWeight: '800', color: colors.textPrimary, marginTop: 4, letterSpacing: 1 },
  note:       { fontSize: 12, color: colors.neutralGray, marginTop: 8, fontStyle: 'italic' },
  section:    { fontSize: 13, fontWeight: '700', color: colors.neutralGray, marginBottom: 8 },
  fundRow:    { backgroundColor: colors.white, borderRadius: 10, padding: 14, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  fundName:   { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  fundType:   { fontSize: 12, color: colors.neutralGray, textTransform: 'capitalize' },
  empty:      { textAlign: 'center', color: colors.neutralGray, marginVertical: 12 },
  cta:        { backgroundColor: colors.primaryGreen, borderRadius: 10, padding: 15, alignItems: 'center', marginTop: 12, marginBottom: 24 },
  ctaText:    { color: colors.white, fontWeight: '700', fontSize: 15 },
})
