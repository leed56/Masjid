import { useCallback, useState } from 'react'
import { View, Text, FlatList, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { getActiveMember } from '@/lib/member'
import { formatLKR } from '@masjidhub/utils'
import { colors } from '@masjidhub/config'

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

interface Fee { id: string; year: number; month: number; amount_due: number; amount_paid: number; status: string }

const BADGE: Record<string, { bg: string; fg: string; label: string }> = {
  paid:           { bg: '#dcfce7', fg: '#166534', label: 'Paid' },
  partially_paid: { bg: '#fef3c7', fg: '#92400e', label: 'Partial' },
  unpaid:         { bg: '#fee2e2', fg: '#991b1b', label: 'Unpaid' },
  overdue:        { bg: '#fee2e2', fg: '#991b1b', label: 'Overdue' },
}

export default function PaymentsScreen() {
  const [fees, setFees] = useState<Fee[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  async function load() {
    const m = await getActiveMember()
    if (m) {
      const { data } = await supabase.from('member_monthly_fees')
        .select('id, year, month, amount_due, amount_paid, status')
        .eq('member_id', m.id)
        .order('year', { ascending: false }).order('month', { ascending: false })
      setFees((data ?? []) as Fee[])
    }
    setLoading(false)
  }

  useFocusEffect(useCallback(() => { load() }, []))

  const outstanding = fees.filter(f => f.status !== 'paid').reduce((s, f) => s + (f.amount_due - f.amount_paid), 0)

  if (loading) return <View style={s.center}><ActivityIndicator color={colors.primaryGreen} /></View>

  return (
    <FlatList
      style={s.container}
      contentContainerStyle={{ padding: 16 }}
      data={fees}
      keyExtractor={f => f.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false) }} />}
      ListHeaderComponent={
        <View style={[s.card, { marginBottom: 16 }]}>
          <Text style={s.cardTitle}>Total Outstanding</Text>
          <Text style={[s.cardValue, { color: outstanding > 0 ? colors.dangerRed : colors.primaryGreen }]}>
            {formatLKR(outstanding)}
          </Text>
        </View>
      }
      ListEmptyComponent={<Text style={s.empty}>No fee records yet.</Text>}
      renderItem={({ item }) => {
        const b = BADGE[item.status] ?? BADGE.unpaid
        return (
          <View style={s.row}>
            <View>
              <Text style={s.month}>{MONTHS[item.month - 1]} {item.year}</Text>
              <Text style={s.sub}>{formatLKR(item.amount_paid)} / {formatLKR(item.amount_due)}</Text>
            </View>
            <View style={[s.badge, { backgroundColor: b.bg }]}>
              <Text style={[s.badgeText, { color: b.fg }]}>{b.label}</Text>
            </View>
          </View>
        )
      }}
    />
  )
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.lightCream },
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.lightCream },
  card:      { backgroundColor: colors.white, borderRadius: 12, padding: 16 },
  cardTitle: { fontSize: 13, color: colors.neutralGray, fontWeight: '600' },
  cardValue: { fontSize: 24, fontWeight: '800', marginTop: 2 },
  row:       { backgroundColor: colors.white, borderRadius: 10, padding: 14, marginBottom: 8, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  month:     { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
  sub:       { fontSize: 12, color: colors.neutralGray, marginTop: 2 },
  badge:     { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  empty:     { textAlign: 'center', color: colors.neutralGray, marginTop: 40 },
})
