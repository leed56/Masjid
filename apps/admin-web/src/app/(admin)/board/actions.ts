'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

const POSITION_ORDER: Record<string, number> = {
  president: 1, vice_president: 2, secretary: 3, joint_secretary: 4,
  treasurer: 5, asst_treasurer: 6, trustee: 7, advisor: 8, committee_member: 9, other: 10,
}

export async function addBoardMember(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const position = (formData.get('position') as string) || 'committee_member'
  const { error } = await supabase.from('board_members').insert({
    masjid_id:  formData.get('masjid_id') as string,
    name:       formData.get('name') as string,
    position,
    phone:      (formData.get('phone') as string) || null,
    email:      (formData.get('email') as string) || null,
    sort_order: POSITION_ORDER[position] ?? 9,
    term_start: (formData.get('term_start') as string) || null,
  })
  if (error) throw new Error(error.message)
  revalidatePath('/board')
}

// Archive the whole serving committee with one end date → it becomes a past committee.
export async function endCurrentTerm(masjid_id: string, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const endDate = (formData.get('end_date') as string) || new Date().toISOString().split('T')[0]
  const { error } = await supabase
    .from('board_members')
    .update({ term_end: endDate })
    .eq('masjid_id', masjid_id)
    .eq('status', 'active')
    .is('term_end', null)
  if (error) throw new Error(error.message)
  revalidatePath('/board')
}

export async function updateBoardMember(id: string, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const position = (formData.get('position') as string) || 'committee_member'
  await supabase.from('board_members').update({
    name:       formData.get('name') as string,
    position,
    phone:      (formData.get('phone') as string) || null,
    email:      (formData.get('email') as string) || null,
    sort_order: POSITION_ORDER[position] ?? 9,
  }).eq('id', id)

  revalidatePath('/board')
  redirect('/board')
}

export async function deleteBoardMember(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('board_members').delete().eq('id', id)
  revalidatePath('/board')
}
