'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createJummaProgram(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id  = (formData.get('masjid_id') as string)?.trim()
  const fee_amount = Number(formData.get('fee_amount') ?? 0)
  const fund_id    = (formData.get('fund_id') as string) || null

  if (!Number.isFinite(fee_amount) || fee_amount < 0) {
    throw new Error('Fee amount cannot be negative')
  }

  const { data: prog, error } = await supabase.from('jumma_programs').insert({
    masjid_id,
    jumma_date:    formData.get('jumma_date') as string,
    moulavi_name:  (formData.get('moulavi_name') as string)?.trim(),
    moulavi_phone: (formData.get('moulavi_phone') as string) || null,
    topic:         (formData.get('topic') as string) || null,
    fee_amount:    Math.round(fee_amount * 100) / 100,
    fee_paid:      false,
    fund_id,
    transport:     (formData.get('transport') as string) || null,
    notes:         (formData.get('notes') as string) || null,
    created_by:    user.id,
  }).select('id').single()

  if (error) throw new Error(error.message)

  if (formData.get('fee_paid') === 'true' && fund_id && fee_amount > 0 && prog) {
    const { error: rpcErr } = await supabase.rpc('rpc_mark_jumma_fee_paid', {
      p_program_id: prog.id,
      p_fund_id:    fund_id,
    })
    if (rpcErr) throw new Error(rpcErr.message)
  }

  revalidatePath('/jumma')
  revalidatePath('/expenses')
  revalidatePath('/funds')
  redirect('/jumma')
}

export async function markFeePaid(id: string, masjid_id: string, fund_id: string | null, _amount?: number) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  if (fund_id) {
    const { error } = await supabase.rpc('rpc_mark_jumma_fee_paid', {
      p_program_id: id,
      p_fund_id:    fund_id,
    })
    if (error) throw new Error(error.message)
  } else {
    const { error } = await supabase
      .from('jumma_programs')
      .update({ fee_paid: true })
      .eq('id', id)
      .eq('masjid_id', masjid_id)
    if (error) throw new Error(error.message)
  }

  revalidatePath('/jumma')
  revalidatePath('/expenses')
  revalidatePath('/funds')
}
