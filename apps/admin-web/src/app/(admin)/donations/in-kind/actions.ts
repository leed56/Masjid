'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createInKindDonation(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.from('in_kind_donations').insert({
    masjid_id:       formData.get('masjid_id') as string,
    item_name:       formData.get('item_name') as string,
    category:        formData.get('category') as string,
    donor_name:      (formData.get('donor_name') as string) || null,
    donor_phone:     (formData.get('donor_phone') as string) || null,
    estimated_value: Number(formData.get('estimated_value') ?? 0),
    quantity:        Number(formData.get('quantity') ?? 1),
    condition:       formData.get('condition') as string,
    status:          formData.get('status') as string,
    received_date:   (formData.get('received_date') as string) || new Date().toISOString().split('T')[0],
    notes:           (formData.get('notes') as string) || null,
  })
  if (error) throw new Error(error.message)
  revalidatePath('/donations/in-kind')
}

export async function updateInKindStatus(id: string, status: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('in_kind_donations').update({ status }).eq('id', id)
  revalidatePath('/donations/in-kind')
}

export async function deleteInKindDonation(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('in_kind_donations').delete().eq('id', id)
  revalidatePath('/donations/in-kind')
}
