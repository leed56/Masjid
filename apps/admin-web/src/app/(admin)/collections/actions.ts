'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createCollection(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id = formData.get('masjid_id') as string
  const fund_id   = (formData.get('fund_id') as string) || null
  const amount    = Number(formData.get('amount') ?? 0)

  const { error } = await supabase.from('collections').insert({
    masjid_id,
    fund_id,
    type:           formData.get('type') as string,
    title:          (formData.get('title') as string) || null,
    amount,
    collected_date: (formData.get('collected_date') as string) || new Date().toISOString().split('T')[0],
    collected_by:   user.id,
    donor_name:     (formData.get('donor_name') as string) || null,
    donor_phone:    (formData.get('donor_phone') as string) || null,
    reference_no:   (formData.get('reference_no') as string) || null,
    notes:          (formData.get('notes') as string) || null,
  })
  if (error) throw new Error(error.message)

  // Post the cash into the selected fund's balance
  if (fund_id && amount > 0) {
    const { data: fund } = await supabase.from('funds').select('current_balance').eq('id', fund_id).single()
    if (fund) {
      await supabase.from('funds').update({ current_balance: (fund.current_balance ?? 0) + amount }).eq('id', fund_id)
    }
  }

  revalidatePath('/collections')
  revalidatePath('/funds')
}

export async function deleteCollection(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Reverse the fund posting before deleting
  const { data: row } = await supabase.from('collections').select('fund_id, amount').eq('id', id).single()
  if (row?.fund_id && row.amount > 0) {
    const { data: fund } = await supabase.from('funds').select('current_balance').eq('id', row.fund_id).single()
    if (fund) {
      await supabase.from('funds').update({ current_balance: (fund.current_balance ?? 0) - row.amount }).eq('id', row.fund_id)
    }
  }

  await supabase.from('collections').delete().eq('id', id)
  revalidatePath('/collections')
  revalidatePath('/funds')
}
