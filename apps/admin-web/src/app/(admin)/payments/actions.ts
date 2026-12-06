'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getTodayColombo } from '@masjidhub/utils'

async function resolveMonthIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  masjid_id: string,
  member_id: string,
  months: string[],
): Promise<string[]> {
  if (!months.length) return []
  const { data: fees } = await supabase
    .from('member_monthly_fees')
    .select('id, year, month')
    .eq('masjid_id', masjid_id)
    .eq('member_id', member_id)

  const wanted = new Set(months)
  return (fees ?? [])
    .filter(f => wanted.has(`${f.year}-${String(f.month).padStart(2, '0')}`))
    .map(f => f.id)
}

export async function recordCashPayment(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id    = (formData.get('masjid_id') as string)?.trim()
  const member_id    = (formData.get('member_id') as string)?.trim()
  const fund_id      = (formData.get('fund_id') as string)?.trim()
  const amount       = Number(formData.get('amount'))
  const payment_date = (formData.get('payment_date') as string) || getTodayColombo()
  const notes        = (formData.get('notes') as string) || null
  const months       = formData.getAll('months[]') as string[]

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero')
  }

  const monthIds = await resolveMonthIds(supabase, masjid_id, member_id, months)

  const { error } = await supabase.rpc('rpc_record_cash_payment', {
    p_masjid_id:    masjid_id,
    p_member_id:    member_id,
    p_fund_id:      fund_id,
    p_amount:       amount,
    p_payment_date: payment_date,
    p_notes:        notes,
    p_month_ids:    monthIds,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/payments')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
  redirect('/payments')
}

export async function uploadPaymentSlip(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id    = (formData.get('masjid_id') as string)?.trim()
  const member_id    = (formData.get('member_id') as string)?.trim()
  const fund_id      = (formData.get('fund_id') as string)?.trim()
  const amount       = Number(formData.get('amount'))
  const payment_date = (formData.get('payment_date') as string) || getTodayColombo()
  const reference_no = (formData.get('reference_no') as string) || null
  const notes        = (formData.get('notes') as string) || null
  const file         = formData.get('slip') as File

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Payment amount must be greater than zero')
  }

  let slip_url: string | null = null
  if (file && file.size > 0) {
    const ext  = (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `${masjid_id}/${member_id}/${Date.now()}.${ext}`
    const { error: uploadErr } = await supabase.storage
      .from('payment-slips')
      .upload(path, file, { upsert: false })
    if (uploadErr) throw new Error(uploadErr.message)
    slip_url = path
  }

  const { error } = await supabase.from('payments').insert({
    masjid_id,
    member_id,
    fund_id,
    amount:       Math.round(amount * 100) / 100,
    method:       'bank_transfer',
    status:       'pending',
    payment_date,
    reference_no,
    slip_url,
    collected_by: user.id,
    notes,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/slips')
  redirect('/slips')
}

export async function approvePayment(paymentId: string, months: string[] = []) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  let monthIds: string[] = []
  if (months.length > 0) {
    const { data: pay } = await supabase.from('payments').select('masjid_id, member_id').eq('id', paymentId).single()
    if (pay) monthIds = await resolveMonthIds(supabase, pay.masjid_id, pay.member_id, months)
  }

  const { error } = await supabase.rpc('rpc_approve_payment', {
    p_payment_id: paymentId,
    p_month_ids:  monthIds,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/slips')
  revalidatePath('/payments')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}

export async function rejectPayment(paymentId: string, reason: string, notes: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.rpc('rpc_reject_payment', {
    p_payment_id: paymentId,
    p_reason:     reason,
    p_notes:      notes || null,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/slips')
  revalidatePath('/dashboard')
}

export async function voidPayment(paymentId: string, reason: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.rpc('rpc_void_payment', {
    p_payment_id: paymentId,
    p_reason:     reason,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/payments')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}
