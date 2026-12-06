'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getTodayColombo } from '@masjidhub/utils'

export async function createCollection(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id = (formData.get('masjid_id') as string)?.trim()
  const fund_id   = (formData.get('fund_id') as string) || null
  const amount    = Number(formData.get('amount') ?? 0)

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Collection amount must be greater than zero')
  }

  const { error } = await supabase.rpc('rpc_create_collection', {
    p_masjid_id:      masjid_id,
    p_fund_id:        fund_id,
    p_type:           formData.get('type') as string,
    p_title:          (formData.get('title') as string) || null,
    p_amount:         amount,
    p_collected_date: (formData.get('collected_date') as string) || getTodayColombo(),
    p_donor_name:     (formData.get('donor_name') as string) || null,
    p_donor_phone:    (formData.get('donor_phone') as string) || null,
    p_reference_no:   (formData.get('reference_no') as string) || null,
    p_notes:          (formData.get('notes') as string) || null,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/collections')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}

export async function deleteCollection(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.rpc('rpc_delete_collection', { p_collection_id: id })
  if (error) throw new Error(error.message)

  revalidatePath('/collections')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}
