import { useCallback, useEffect, useState } from 'react'
import { View, Text, ScrollView, StyleSheet, RefreshControl, ActivityIndicator } from 'react-native'
import { useFocusEffect } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { getActiveMember, type MemberRecord } from '@/lib/member'
import { formatLKR } from '@masjidhub/utils'
import { colors } from '@masjidhub/config'

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']

export default function HomeScreen() {
  const [member, setMember] = useState<MemberRecord | null>(null)
  const [fee, setFee]       = useState<{ amount_due: number; amount_paid: number; status: string } | null>(null)
  const [ann, setAnn]       = useState<{ title: string; body: string } | null>(null)
  const [jumma, setJumma]   = useState<{ moulavi_name: string; topic: string | null } | null>(null)
  const [specials, setSpecials] = useState<{ id: string; type: string; title: string | null; event_date: string | null; start_time: string | null; khateeb_name: string | null; location: string | null }[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  async function load() {
    const m = await getActiveMember()
    setMember(m)
    if (m) {
      const now = new Date()
      const today = now.toISOString().split('T')[0]
      const fri = new Date(now)
      fri.setDate(now.getDate() + ((5 - now.getDay() + 7) % 7))
      const thisFriStr = fri.toISOString().split('T')[0]

      const [{ data: feeRow }, { data: annRow }, { data: spRows }, { data: jummaRow }] = await Promise.all([
        supabase.from('member_monthly_fees')
          .select('amount_due, amount_paid, status')
          .eq('member_id', m.id).eq('year', now.getFullYear()).eq('month', now.getMonth() + 1)
          .maybeSingle(),
        supabase.from('announcements')
          .select('title, body').eq('masjid_id', m.masjid_id)
          .order('created_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('ramadan_special_programs')
          .select('id, type, title, event_date, start_time, khateeb_name, location')
          .eq('masjid_id', m.masjid_id).gte('event_date', today)
          .order('event_date', { ascending: true }).limit(3),
        supabase.from('jumma_programs')
          .select('moulavi_name, topic')
          .eq('masjid_id', m.masjid_id).eq('jumma_date', thisFriStr).maybeSingle(),
      ])
      setFee(feeRow as any)
      setAnn(annRow as any)
      setSpecials((spRows ?? []) as any)
      setJumma(jummaRow as any)
    }
    setLoading(false)
  }

  useEffect(() => { load() }, [])
  useFocusEffect(useCallback(() => { load() }, []))

  const now = new Date()
  const monthLabel = `${MONTHS[now.getMonth()]} ${now.getFullYear()}`
  const paid = fee && fee.status === 'paid'

  if (loading) {
    return <View style={s.center}><ActivityIndicator color={colors.primaryGreen} /></View>
  }

  return (
    <ScrollView
      style={s.container}
      contentContainerStyle={{ padding: 16 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={async () => { setRefreshing(true); await load(); setRefreshing(false) }} />}
    >
      <Text style={s.greeting}>As-salamu alaykum</Text>
      <Text style={s.name}>{member?.full_name ?? 'Member'}</Text>
      {member && <Text style={s.code}>Member #{member.member_code}</Text>}

      <View style={s.card}>
        <Text style={s.cardTitle}>Monthly Fee — {monthLabel}</Text>
        {fee ? (
          <>
            <Text style={[s.cardValue, { color: paid ? colors.primaryGreen : colors.warningAmber }]}>
              {paid ? 'Paid' : 'Due'}
            </Text>
            <Text style={s.cardSub}>
              {paid
                ? `${formatLKR(fee.amount_paid)} received — Jazak Allahu Khairan`
                : `${formatLKR(fee.amount_due - fee.amount_paid)} outstanding`}
            </Text>
          </>
        ) : (
          <Text style={s.cardSub}>No fee record for this month yet.</Text>
        )}
      </View>

      {jumma?.moulavi_name && (
        <View style={s.card}>
          <Text style={s.cardTitle}>This Friday's Jumma</Text>
          <Text style={s.annTitle}>{jumma.moulavi_name}</Text>
          {jumma.topic ? <Text style={s.cardSub}>📋 {jumma.topic}</Text> : null}
        </View>
      )}

      <View style={s.card}>
        <Text style={s.cardTitle}>Latest Announcement</Text>
        {ann ? (
          <>
            <Text style={s.annTitle}>{ann.title}</Text>
            <Text style={s.cardSub} numberOfLines={3}>{ann.body}</Text>
          </>
        ) : (
          <Text style={s.cardSub}>No announcements yet.</Text>
        )}
      </View>

      {specials.length > 0 && (
        <View style={s.card}>
          <Text style={s.cardTitle}>Upcoming Programs</Text>
          {specials.map(sp => (
            <View key={sp.id} style={s.spRow}>
              <Text style={s.spTitle}>{SPECIAL_LABELS[sp.type] ?? sp.title ?? 'Program'}</Text>
              <Text style={s.cardSub}>
                {sp.event_date ? new Date(sp.event_date).toLocaleDateString('en-LK', { weekday: 'short', day: 'numeric', month: 'short' }) : ''}
                {sp.start_time ? ` · ${sp.start_time.slice(0, 5)}` : ''}
                {sp.location ? ` · ${sp.location}` : ''}
              </Text>
              {sp.khateeb_name && <Text style={s.cardSub}>Moulavi: {sp.khateeb_name}</Text>}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  )
}

const SPECIAL_LABELS: Record<string, string> = {
  laylatul_qadr: '🌙 27th Night Program',
  eid_fitr: '🕌 Eid al-Fitr Prayer',
  eid_adha: '🕌 Eid al-Adha Prayer',
  other: 'Special Program',
}

const s = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.lightCream },
  center:    { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.lightCream },
  greeting:  { fontSize: 14, color: colors.neutralGray, marginBottom: 2 },
  name:      { fontSize: 22, fontWeight: '700', color: colors.textPrimary },
  code:      { fontSize: 13, color: colors.neutralGray, marginBottom: 20 },
  card:      { backgroundColor: colors.white, borderRadius: 12, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  cardTitle: { fontSize: 13, color: colors.neutralGray, fontWeight: '600', marginBottom: 6 },
  cardValue: { fontSize: 26, fontWeight: '800', marginBottom: 2 },
  cardSub:   { fontSize: 14, color: colors.neutralGray },
  annTitle:  { fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 4 },
  spRow:     { paddingVertical: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.neutralGrayLight },
  spTitle:   { fontSize: 15, fontWeight: '600', color: colors.textPrimary, marginBottom: 2 },
})
