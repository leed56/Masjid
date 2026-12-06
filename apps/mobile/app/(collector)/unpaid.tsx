import { useEffect, useState } from 'react'
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native'
import { router } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { colors } from '@masjidhub/config'
import { useT } from '@/lib/i18n/LanguageContext'

interface UnpaidMember {
  member_id:    string
  full_name:    string
  member_code:  string
  area_name:    string | null
  house_no:     string | null
  months_count: number
  total_due:    number
}

export default function UnpaidScreen() {
  const t = useT()
  const [members, setMembers]       = useState<UnpaidMember[]>([])
  const [refreshing, setRefreshing] = useState(false)
  const [masjidId, setMasjidId]     = useState<string | null>(null)
  const [loading, setLoading]       = useState(true)

  const now   = new Date()
  const year  = now.getFullYear()
  const month = now.getMonth() + 1

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      supabase.from('masjid_users').select('masjid_id').eq('user_id', user.id).eq('status', 'active').single()
        .then(({ data }) => { if (data) { setMasjidId(data.masjid_id); load(data.masjid_id) } })
    })
  }, [])

  async function load(mid: string) {
    const { data } = await supabase
      .from('member_monthly_fees')
      .select('member_id, amount_due, members(full_name, member_code, house_no, building_name, masjid_areas(name))')
      .eq('masjid_id', mid)
      .in('status', ['unpaid', 'overdue'])
      .eq('year', year).eq('month', month)

    if (!data) { setLoading(false); return }

    const map = new Map<string, UnpaidMember>()
    for (const row of data) {
      const m = row.members as any
      if (!m) continue
      const existing = map.get(row.member_id)
      if (existing) {
        existing.months_count += 1
        existing.total_due    += row.amount_due
      } else {
        map.set(row.member_id, {
          member_id:    row.member_id,
          full_name:    m.full_name,
          member_code:  m.member_code,
          area_name:    m.masjid_areas?.name ?? null,
          house_no:     m.house_no ?? m.building_name ?? null,
          months_count: 1,
          total_due:    row.amount_due,
        })
      }
    }

    // Sort by area then name
    const sorted = Array.from(map.values()).sort((a, b) => {
      const aArea = a.area_name ?? 'zzz'
      const bArea = b.area_name ?? 'zzz'
      if (aArea !== bArea) return aArea.localeCompare(bArea)
      return a.full_name.localeCompare(b.full_name)
    })

    setMembers(sorted)
    setLoading(false)
  }

  async function onRefresh() {
    setRefreshing(true)
    if (masjidId) await load(masjidId)
    setRefreshing(false)
  }

  const totalDue = members.reduce((s, m) => s + m.total_due, 0)

  // Group by area for section headers
  const grouped: { area: string | null; rows: UnpaidMember[] }[] = []
  for (const m of members) {
    const last = grouped[grouped.length - 1]
    if (!last || last.area !== m.area_name) {
      grouped.push({ area: m.area_name, rows: [m] })
    } else {
      last.rows.push(m)
    }
  }

  return (
    <ScrollView style={s.container} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
      {/* Summary banner */}
      <View style={s.summary}>
        <Text style={s.summaryCount}>{members.length} members unpaid · {now.toLocaleString('en', { month: 'long', year: 'numeric' })}</Text>
        <Text style={s.summaryAmt}>LKR {totalDue.toLocaleString()}</Text>
        <Text style={s.summaryHint}>Tap a member to collect payment</Text>
      </View>

      {loading && <Text style={s.empty}>{t('gen_loading')}</Text>}

      {!loading && members.length === 0 && (
        <View style={s.allPaidBox}>
          <Text style={s.allPaidIcon}>✅</Text>
          <Text style={s.allPaidText}>{t('unpaid_no_data')}</Text>
        </View>
      )}

      {grouped.map(group => (
        <View key={group.area ?? '__none__'}>
          {/* Area header */}
          <View style={s.areaHeader}>
            <Text style={s.areaHeaderText}>
              {group.area ? `📍 ${group.area}` : 'No Area Assigned'}
            </Text>
            <Text style={s.areaCount}>{group.rows.length}</Text>
          </View>

          {group.rows.map(m => (
            <TouchableOpacity
              key={m.member_id}
              style={s.card}
              onPress={() => router.push({ pathname: '/(collector)/collect', params: { memberId: m.member_id } })}>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{m.full_name}</Text>
                <Text style={s.sub}>
                  {m.member_code}
                  {m.house_no ? ` · ${m.house_no}` : ''}
                </Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.due}>LKR {m.total_due.toLocaleString()}</Text>
                {m.months_count > 1 && (
                  <View style={s.badge}>
                    <Text style={s.badgeText}>{m.months_count} {t('unpaid_months')}</Text>
                  </View>
                )}
                <Text style={s.collectHint}>{t('unpaid_collect')} →</Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      ))}

      <View style={{ height: 32 }} />
    </ScrollView>
  )
}

const s = StyleSheet.create({
  container:      { flex: 1, backgroundColor: '#f5f5f0' },
  summary:        { margin: 12, backgroundColor: '#dc2626', borderRadius: 14, padding: 18, alignItems: 'center' },
  summaryCount:   { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },
  summaryAmt:     { color: 'white', fontSize: 28, fontWeight: '800', marginTop: 4 },
  summaryHint:    { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 4 },
  areaHeader:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginHorizontal: 12, marginTop: 16, marginBottom: 6, paddingHorizontal: 4 },
  areaHeaderText: { fontSize: 13, fontWeight: '700', color: colors.deepTeal },
  areaCount:      { fontSize: 12, fontWeight: '700', color: colors.deepTeal, backgroundColor: '#e0f2fe', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  card:           { marginHorizontal: 12, marginBottom: 6, backgroundColor: 'white', borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 3, elevation: 1 },
  name:           { fontSize: 15, fontWeight: '600', color: '#111' },
  sub:            { fontSize: 12, color: '#6b7280', marginTop: 2 },
  due:            { fontSize: 15, fontWeight: '700', color: '#dc2626' },
  badge:          { backgroundColor: '#fee2e2', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, marginTop: 3 },
  badgeText:      { fontSize: 10, color: '#dc2626', fontWeight: '700' },
  collectHint:    { fontSize: 11, color: colors.primaryGreen, fontWeight: '700', marginTop: 4 },
  empty:          { textAlign: 'center', color: '#9ca3af', fontSize: 14, padding: 48 },
  allPaidBox:     { alignItems: 'center', padding: 60 },
  allPaidIcon:    { fontSize: 48, marginBottom: 12 },
  allPaidText:    { fontSize: 16, fontWeight: '700', color: colors.primaryGreen },
})
