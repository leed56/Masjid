'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createFund(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const opening = Number(formData.get('opening_balance') ?? 0)
  if (!Number.isFinite(opening) || opening < 0) {
    throw new Error('Opening balance cannot be negative')
  }

  const rounded = Math.round(opening * 100) / 100
  const { error } = await supabase.from('funds').insert({
    masjid_id:       (formData.get('masjid_id') as string)?.trim(),
    name:            (formData.get('name') as string)?.trim(),
    type:            formData.get('type') as string,
    opening_balance: rounded,
    current_balance: rounded,
    visibility:      (formData.get('visibility') as string) || 'private',
    is_restricted:   formData.get('is_restricted') === 'true',
  })

  if (error) throw new Error(error.message)
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}

export async function transferFunds(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const from_fund_id = (formData.get('from_fund_id') as string)?.trim()
  const to_fund_id   = (formData.get('to_fund_id') as string)?.trim()
  const amount       = Number(formData.get('amount'))
  const notes        = (formData.get('notes') as string) || null
  const masjid_id    = (formData.get('masjid_id') as string)?.trim()

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Transfer amount must be greater than zero')
  }

  const { error } = await supabase.rpc('rpc_transfer_funds', {
    p_masjid_id:    masjid_id,
    p_from_fund_id: from_fund_id,
    p_to_fund_id:   to_fund_id,
    p_amount:       amount,
    p_notes:        notes,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/funds')
  revalidatePath('/dashboard')
}
