'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createBill(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const amount = Number(formData.get('amount') ?? 0)
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Bill amount must be greater than zero')
  }

  const { error } = await supabase.from('bills').insert({
    masjid_id:      (formData.get('masjid_id') as string)?.trim(),
    fund_id:        (formData.get('fund_id') as string) || null,
    utility_type:   formData.get('utility_type') as string,
    provider:       (formData.get('provider') as string) || null,
    account_no:     (formData.get('account_no') as string) || null,
    billing_period: (formData.get('billing_period') as string) || null,
    amount:         Math.round(amount * 100) / 100,
    due_date:       (formData.get('due_date') as string) || null,
    notes:          (formData.get('notes') as string) || null,
  })
  if (error) throw new Error(error.message)
  revalidatePath('/bills')
}

export async function markBillPaid(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.rpc('rpc_mark_bill_paid', { p_bill_id: id })
  if (error) throw new Error(error.message)

  revalidatePath('/bills')
  revalidatePath('/expenses')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}

export async function deleteBill(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.rpc('rpc_delete_bill', { p_bill_id: id })
  if (error) throw new Error(error.message)

  revalidatePath('/bills')
  revalidatePath('/expenses')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}
