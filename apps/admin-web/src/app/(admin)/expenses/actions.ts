'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getTodayColombo } from '@masjidhub/utils'

export async function createExpense(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id    = (formData.get('masjid_id') as string)?.trim()
  const fund_id      = (formData.get('fund_id') as string)?.trim()
  const category     = (formData.get('category') as string)?.trim()
  const amount       = Number(formData.get('amount'))
  const expense_date = (formData.get('expense_date') as string) || getTodayColombo()
  const paid_to      = (formData.get('paid_to') as string) || null
  const method       = (formData.get('method') as string) || 'cash'
  const notes        = (formData.get('notes') as string) || null
  const status       = (formData.get('status') as string) || 'pending'
  const file         = formData.get('bill') as File

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Expense amount must be greater than zero')
  }

  let bill_url: string | null = null
  if (file && file.size > 0) {
    const ext  = (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `${masjid_id}/${Date.now()}.${ext}`
    const { error: uploadErr } = await supabase.storage.from('expense-bills').upload(path, file)
    if (uploadErr) throw new Error(uploadErr.message)
    bill_url = path
  }

  const { error } = await supabase.rpc('rpc_create_expense', {
    p_masjid_id:    masjid_id,
    p_fund_id:      fund_id,
    p_category:     category,
    p_amount:       amount,
    p_expense_date: expense_date,
    p_paid_to:      paid_to,
    p_method:       method,
    p_bill_url:     bill_url,
    p_notes:        notes,
    p_status:       status,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/expenses')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
  redirect('/expenses')
}

export async function approveExpense(expenseId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.rpc('rpc_approve_expense', { p_expense_id: expenseId })
  if (error) throw new Error(error.message)

  revalidatePath('/expenses')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}

export async function softDeleteExpense(expenseId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.rpc('rpc_soft_delete_expense', { p_expense_id: expenseId })
  if (error) throw new Error(error.message)

  revalidatePath('/expenses')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}
