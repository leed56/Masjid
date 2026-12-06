'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

// Map a bill utility_type onto the matching expenses.category
const EXPENSE_CATEGORY: Record<string, string> = {
  electricity: 'electricity',
  water:       'water',
  internet:    'internet',
  telephone:   'internet',
  gas:         'other',
  other:       'other',
}

export async function createBill(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.from('bills').insert({
    masjid_id:      formData.get('masjid_id') as string,
    fund_id:        (formData.get('fund_id') as string) || null,
    utility_type:   formData.get('utility_type') as string,
    provider:       (formData.get('provider') as string) || null,
    account_no:     (formData.get('account_no') as string) || null,
    billing_period: (formData.get('billing_period') as string) || null,
    amount:         Number(formData.get('amount') ?? 0),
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

  const { data: bill } = await supabase.from('bills').select('*').eq('id', id).single()
  if (!bill || bill.paid) return

  const today = new Date().toISOString().split('T')[0]

  // Only create a linked expense + post to a fund when a fund is assigned
  // (expenses.fund_id is NOT NULL, so a fundless bill must not insert an expense).
  let expenseId: string | null = null
  if (bill.fund_id) {
    const { data: expense } = await supabase.from('expenses').insert({
      masjid_id:    bill.masjid_id,
      fund_id:      bill.fund_id,
      category:     EXPENSE_CATEGORY[bill.utility_type] ?? 'other',
      amount:       bill.amount,
      expense_date: today,
      paid_to:      bill.provider,
      method:       'bank',
      status:       'paid',
      approved_by:  user.id,
      notes:        `Bill payment — ${bill.utility_type}${bill.billing_period ? ' (' + bill.billing_period + ')' : ''}`,
    }).select('id').single()
    expenseId = expense?.id ?? null

    if (bill.amount > 0) {
      const { data: fund } = await supabase.from('funds').select('current_balance').eq('id', bill.fund_id).single()
      if (fund) {
        await supabase.from('funds').update({ current_balance: (fund.current_balance ?? 0) - bill.amount }).eq('id', bill.fund_id)
      }
    }
  }

  await supabase.from('bills').update({
    paid:       true,
    paid_date:  today,
    expense_id: expenseId,
  }).eq('id', id)

  revalidatePath('/bills')
  revalidatePath('/expenses')
  revalidatePath('/funds')
}

export async function deleteBill(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('bills').delete().eq('id', id)
  revalidatePath('/bills')
}
