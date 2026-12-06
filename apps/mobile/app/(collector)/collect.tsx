import { useState, useEffect } from 'react'
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  StyleSheet, Modal, ActivityIndicator,
} from 'react-native'
import { useLocalSearchParams } from 'expo-router'
import { supabase } from '@/lib/supabase'
import { colors } from '@masjidhub/config'
import { useT } from '@/lib/i18n/LanguageContext'

interface Member {
  id:                   string
  full_name:            string
  member_code:          string
  monthly_fee_amount:   number
  masjid_id:            string
  house_no:             string | null
  area_name:            string | null
}

interface UnpaidMonth {
  id:         string
  year:       number
  month:      number
  amount_due: number
  status:     string
}

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

export default function CollectScreen() {
  const t = useT()
  const params = useLocalSearchParams<{ memberId?: string }>()

  const [search,    setSearch]   = useState('')
  const [results,   setResults]  = useState<Member[]>([])
  const [selected,  setSelected] = useState<Member | null>(null)
  const [unpaid,    setUnpaid]   = useState<UnpaidMonth[]>([])
  const [chosen,    setChosen]   = useState<string[]>([])
  const [amount,    setAmount]   = useState('')
  const [method,    setMethod]   = useState<'cash' | 'bank_transfer' | 'cheque'>('cash')
  const [note,      setNote]     = useState('')
  const [funds,     setFunds]    = useState<{ id: string; name: string }[]>([])
  const [fundId,    setFundId]   = useState<string | null>(null)
  const [masjidId,  setMasjidId] = useState<string | null>(null)
  const [userId,    setUserId]   = useState<string | null>(null)
  const [submitting,setSubmit]   = useState(false)
  const [receipt,   setReceipt]  = useState<ReceiptData | null>(null)

  interface ReceiptData {
    memberName:  string
    memberCode:  string
    amount:      number
    method:      string
    months:      string[]
    paymentId:   string
    collectedAt: string
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      setUserId(user.id)
      supabase.from('masjid_users').select('masjid_id').eq('user_id', user.id).single()
        .then(({ data }) => {
          if (!data) return
          setMasjidId(data.masjid_id)
          supabase.from('funds').select('id, name').eq('masjid_id', data.masjid_id).eq('status', 'active')
            .then(({ data: f }) => { setFunds(f ?? []); setFundId(f?.[0]?.id ?? null) })

          // If navigated from unpaid list with a memberId, auto-load that member
          if (params.memberId) loadMemberById(params.memberId, data.masjid_id)
        })
    })
  }, [params.memberId])

  async function loadMemberById(id: string, mid: string) {
    const { data } = await supabase
      .from('members')
      .select('id, full_name, member_code, monthly_fee_amount, masjid_id, house_no, masjid_areas(name)')
      .eq('id', id).single()
    if (!data) return
    const m: Member = {
      id:                 data.id,
      full_name:          data.full_name,
      member_code:        data.member_code,
      monthly_fee_amount: data.monthly_fee_amount,
      masjid_id:          data.masjid_id,
      house_no:           data.house_no,
      area_name:          (data.masjid_areas as any)?.name ?? null,
    }
    await selectMember(m)
  }

  async function searchMembers(text: string) {
    setSearch(text)
    if (text.length < 2) { setResults([]); return }
    const { data } = await supabase
      .from('members')
      .select('id, full_name, member_code, monthly_fee_amount, masjid_id, house_no, masjid_areas(name)')
      .or(`full_name.ilike.%${text}%,member_code.ilike.%${text}%`)
      .eq('status', 'active')
      .limit(8)
    setResults((data ?? []).map((d: any) => ({
      id: d.id, full_name: d.full_name, member_code: d.member_code,
      monthly_fee_amount: d.monthly_fee_amount, masjid_id: d.masjid_id,
      house_no: d.house_no, area_name: d.masjid_areas?.name ?? null,
    })))
  }

  async function selectMember(m: Member) {
    setSelected(m)
    setResults([])
    setSearch(m.full_name)

    const { data } = await supabase
      .from('member_monthly_fees')
      .select('id, year, month, amount_due, status')
      .eq('member_id', m.id)
      .in('status', ['unpaid', 'overdue', 'partially_paid'])
      .order('year').order('month')
      .limit(24)

    const fees = data ?? []
    setUnpaid(fees)
    // Auto-select all unpaid months
    const ids  = fees.map(f => f.id)
    setChosen(ids)
    setAmount(String(fees.reduce((s, f) => s + f.amount_due, 0)))
  }

  function toggleMonth(id: string) {
    const next = chosen.includes(id) ? chosen.filter(x => x !== id) : [...chosen, id]
    setChosen(next)
    setAmount(String(unpaid.filter(u => next.includes(u.id)).reduce((s, u) => s + u.amount_due, 0)))
  }

  function reset() {
    setSelected(null); setSearch(''); setResults([])
    setUnpaid([]); setChosen([]); setAmount(''); setNote('')
    setReceipt(null)
  }

  async function submit() {
    if (!selected || !fundId || !amount || Number(amount) <= 0) return
    if (chosen.length === 0) return
    setSubmit(true)
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      const today = new Date().toISOString().split('T')[0]

      // Insert payment record
      const { data: payment, error } = await supabase.from('payments').insert({
        masjid_id:    selected.masjid_id,
        member_id:    selected.id,
        fund_id:      fundId,
        amount:       Number(amount),
        method,
        payment_date: today,
        status:       'approved',
        collected_by: user.id,
        notes:        note || null,
      }).select('id').single()

      if (error) throw error

      // Mark chosen months as paid
      const amtPer = Number(amount) / chosen.length
      for (const feeId of chosen) {
        const fee = unpaid.find(u => u.id === feeId)
        await supabase.from('member_monthly_fees').update({
          status:      'paid',
          amount_paid: fee?.amount_due ?? amtPer,
          paid_date:   today,
          payment_id:  payment.id,
        }).eq('id', feeId)
      }

      // Credit fund balance
      const { data: fund } = await supabase.from('funds').select('current_balance').eq('id', fundId).single()
      if (fund) {
        await supabase.from('funds').update({
          current_balance: fund.current_balance + Number(amount),
        }).eq('id', fundId)
      }

      // Show receipt
      const monthLabels = chosen.map(id => {
        const f = unpaid.find(u => u.id === id)
        return f ? `${MONTHS[f.month - 1]} ${f.year}` : ''
      }).filter(Boolean)

      setReceipt({
        memberName:  selected.full_name,
        memberCode:  selected.member_code,
        amount:      Number(amount),
        method,
        months:      monthLabels,
        paymentId:   payment.id.slice(0, 8).toUpperCase(),
        collectedAt: new Date().toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' }),
      })
    } catch (e: any) {
      // show inline error
      console.error(e.message)
    } finally {
      setSubmit(false)
    }
  }

  return (
    <>
      <ScrollView style={s.container} keyboardShouldPersistTaps="handled">

        {/* Search */}
        <View style={s.section}>
          <Text style={s.label}>{t('col_select_member')}</Text>
          <TextInput
            style={s.input}
            value={search}
            onChangeText={searchMembers}
            placeholder="Name or member code…"
            placeholderTextColor="#9ca3af"
            editable={!selected}
          />
          {selected && (
            <TouchableOpacity onPress={reset} style={s.changeBtn}>
              <Text style={s.changeBtnText}>✕ Change member</Text>
            </TouchableOpacity>
          )}
          {results.map(m => (
            <TouchableOpacity key={m.id} style={s.suggestion} onPress={() => selectMember(m)}>
              <Text style={s.suggestName}>{m.full_name}</Text>
              <Text style={s.suggestSub}>
                {m.member_code}
                {m.area_name ? ` · ${m.area_name}` : ''}
                {m.house_no  ? ` · ${m.house_no}`  : ''}
                {' · LKR '}{m.monthly_fee_amount}/mo
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {selected && (
          <>
            {/* Member card */}
            <View style={s.memberCard}>
              <Text style={s.memberName}>{selected.full_name}</Text>
              <Text style={s.memberSub}>
                {selected.member_code}
                {selected.area_name ? ` · ${selected.area_name}` : ''}
                {selected.house_no  ? ` · ${selected.house_no}`  : ''}
              </Text>
            </View>

            {/* Month selection */}
            {unpaid.length > 0 ? (
              <View style={s.section}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                  <Text style={s.label}>{t('col_unpaid_months')}</Text>
                  <TouchableOpacity onPress={() => {
                    if (chosen.length === unpaid.length) { setChosen([]); setAmount('0') }
                    else { setChosen(unpaid.map(u => u.id)); setAmount(String(unpaid.reduce((s, u) => s + u.amount_due, 0))) }
                  }}>
                    <Text style={{ fontSize: 12, color: colors.primaryGreen, fontWeight: '700' }}>
                      {chosen.length === unpaid.length ? t('col_deselect_all') : t('col_select_all')}
                    </Text>
                  </TouchableOpacity>
                </View>
                {unpaid.map(u => {
                  const on = chosen.includes(u.id)
                  return (
                    <TouchableOpacity key={u.id} onPress={() => toggleMonth(u.id)}
                      style={[s.monthRow, on && s.monthRowActive]}>
                      <View style={[s.check, on && s.checkActive]}>
                        {on && <Text style={{ color: 'white', fontSize: 11, fontWeight: '700' }}>✓</Text>}
                      </View>
                      <Text style={[s.monthLabel, on && { color: colors.primaryGreen, fontWeight: '700' }]}>
                        {MONTHS[u.month - 1]} {u.year}
                        {u.status === 'overdue' ? ' ⚠' : ''}
                      </Text>
                      <Text style={[s.monthAmt, on && { color: colors.primaryGreen }]}>
                        LKR {u.amount_due.toLocaleString()}
                      </Text>
                    </TouchableOpacity>
                  )
                })}
              </View>
            ) : (
              <View style={[s.section, { alignItems: 'center', paddingVertical: 24 }]}>
                <Text style={{ fontSize: 32, marginBottom: 8 }}>✅</Text>
                <Text style={{ color: colors.primaryGreen, fontWeight: '700', fontSize: 15 }}>All fees paid</Text>
              </View>
            )}

            {chosen.length > 0 && (
              <>
                {/* Amount */}
                <View style={s.section}>
                  <Text style={s.label}>Amount (LKR)</Text>
                  <TextInput style={[s.input, s.amtInput]} value={amount}
                    onChangeText={setAmount} keyboardType="numeric" placeholder="0"
                    placeholderTextColor="#9ca3af" />
                </View>

                {/* Method */}
                <View style={s.section}>
                  <Text style={s.label}>{t('col_payment_method')}</Text>
                  <View style={s.pills}>
                    {(['cash', 'bank_transfer', 'cheque'] as const).map(m => (
                      <TouchableOpacity key={m} onPress={() => setMethod(m)}
                        style={[s.pill, method === m && s.pillActive]}>
                        <Text style={[s.pillText, method === m && s.pillTextActive]}>
                          {m === 'cash' ? `💵 ${t('col_cash')}` : m === 'bank_transfer' ? `🏦 ${t('col_bank')}` : `📄 ${t('col_cheque')}`}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Fund selector */}
                {funds.length > 1 && (
                  <View style={s.section}>
                    <Text style={s.label}>Fund</Text>
                    <View style={s.pills}>
                      {funds.map(f => (
                        <TouchableOpacity key={f.id} onPress={() => setFundId(f.id)}
                          style={[s.pill, fundId === f.id && s.pillActive]}>
                          <Text style={[s.pillText, fundId === f.id && s.pillTextActive]}>{f.name}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                )}

                {/* Note */}
                <View style={s.section}>
                  <Text style={s.label}>{t('col_note')}</Text>
                  <TextInput style={s.input} value={note} onChangeText={setNote}
                    placeholder="e.g. cheque no, partial payment reason…"
                    placeholderTextColor="#9ca3af" />
                </View>

                <TouchableOpacity
                  style={[s.submitBtn, (submitting || chosen.length === 0) && { opacity: 0.5 }]}
                  onPress={submit} disabled={submitting || chosen.length === 0}>
                  {submitting
                    ? <ActivityIndicator color="white" />
                    : <>
                        <Text style={s.submitText}>{t('col_record')}</Text>
                        <Text style={s.submitAmt}>LKR {Number(amount || 0).toLocaleString()}</Text>
                      </>
                  }
                </TouchableOpacity>
              </>
            )}
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Receipt modal */}
      <Modal visible={!!receipt} transparent animationType="slide">
        <View style={s.modalOverlay}>
          <View style={s.modal}>
            <Text style={s.receiptIcon}>✅</Text>
            <Text style={s.receiptTitle}>{t('col_record')} ✓</Text>

            <View style={s.receiptCard}>
              <ReceiptRow label="Member"   value={receipt?.memberName ?? ''} />
              <ReceiptRow label="Code"     value={receipt?.memberCode ?? ''} />
              <ReceiptRow label="Amount"   value={`LKR ${receipt?.amount.toLocaleString()}`} bold />
              <ReceiptRow label="Method"   value={receipt?.method.replace(/_/g, ' ') ?? ''} />
              <ReceiptRow label="Months"   value={receipt?.months.join(', ') ?? ''} />
              <ReceiptRow label="Ref"      value={`#${receipt?.paymentId}`} />
              <ReceiptRow label="Time"     value={receipt?.collectedAt ?? ''} />
            </View>

            <View style={s.modalBtns}>
              <TouchableOpacity style={s.modalBtnSecondary} onPress={reset}>
                <Text style={s.modalBtnSecondaryText}>{t('col_close')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </>
  )
}

function ReceiptRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' }}>
      <Text style={{ fontSize: 13, color: '#6b7280' }}>{label}</Text>
      <Text style={{ fontSize: 13, fontWeight: bold ? '800' : '600', color: bold ? colors.primaryGreen : '#111' }}>{value}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  container:        { flex: 1, backgroundColor: '#f5f5f0' },
  section:          { margin: 12, marginBottom: 0, backgroundColor: 'white', borderRadius: 12, padding: 16 },
  label:            { fontSize: 11, fontWeight: '700', color: '#6b7280', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.5 },
  input:            { borderWidth: 1, borderColor: '#e5e7eb', borderRadius: 8, padding: 12, fontSize: 15, color: '#111', backgroundColor: 'white' },
  amtInput:         { fontSize: 22, fontWeight: '700', color: colors.primaryGreen, textAlign: 'center', paddingVertical: 14 },
  changeBtn:        { marginTop: 8, alignSelf: 'flex-start' },
  changeBtnText:    { fontSize: 12, color: '#dc2626', fontWeight: '600' },
  suggestion:       { borderTopWidth: 1, borderColor: '#f3f4f6', paddingVertical: 10 },
  suggestName:      { fontSize: 14, fontWeight: '600', color: '#111' },
  suggestSub:       { fontSize: 12, color: '#6b7280', marginTop: 2 },
  memberCard:       { margin: 12, marginBottom: 0, backgroundColor: colors.primaryGreen, borderRadius: 12, padding: 16 },
  memberName:       { fontSize: 17, fontWeight: '700', color: 'white' },
  memberSub:        { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 3 },
  monthRow:         { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#f9fafb' },
  monthRowActive:   { backgroundColor: '#f0fdf4', marginHorizontal: -16, paddingHorizontal: 16, borderRadius: 0 },
  check:            { width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: '#d1d5db', alignItems: 'center', justifyContent: 'center' },
  checkActive:      { backgroundColor: colors.primaryGreen, borderColor: colors.primaryGreen },
  monthLabel:       { flex: 1, fontSize: 14, color: '#374151' },
  monthAmt:         { fontSize: 14, fontWeight: '600', color: '#374151' },
  pills:            { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  pill:             { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: '#e5e7eb', backgroundColor: 'white' },
  pillActive:       { backgroundColor: colors.deepTeal, borderColor: colors.deepTeal },
  pillText:         { fontSize: 13, fontWeight: '600', color: '#374151' },
  pillTextActive:   { color: 'white' },
  submitBtn:        { margin: 12, marginTop: 16, backgroundColor: colors.primaryGreen, borderRadius: 14, padding: 20, alignItems: 'center' },
  submitText:       { color: 'white', fontWeight: '700', fontSize: 13, opacity: 0.9 },
  submitAmt:        { color: 'white', fontWeight: '800', fontSize: 22, marginTop: 2 },
  // Modal
  modalOverlay:     { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modal:            { backgroundColor: 'white', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: 40 },
  receiptIcon:      { fontSize: 44, textAlign: 'center', marginBottom: 8 },
  receiptTitle:     { fontSize: 20, fontWeight: '800', textAlign: 'center', color: '#111', marginBottom: 20 },
  receiptCard:      { backgroundColor: '#f9fafb', borderRadius: 12, padding: 16, marginBottom: 20 },
  modalBtns:        { gap: 10 },
  modalBtnSecondary:{ backgroundColor: colors.primaryGreen, borderRadius: 12, padding: 16, alignItems: 'center' },
  modalBtnSecondaryText: { color: 'white', fontWeight: '700', fontSize: 16 },
})
