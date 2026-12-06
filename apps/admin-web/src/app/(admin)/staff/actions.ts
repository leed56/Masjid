'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function addStaff(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.from('staff').insert({
    masjid_id:     formData.get('masjid_id') as string,
    full_name:     formData.get('full_name') as string,
    role:          formData.get('role') as string,
    phone:         (formData.get('phone') as string) || null,
    address:       (formData.get('address') as string) || null,
    start_date:    (formData.get('start_date') as string) || new Date().toISOString().split('T')[0],
    salary_amount: formData.get('salary_amount') ? Number(formData.get('salary_amount')) : 0,
    salary_cycle:  (formData.get('salary_cycle') as string) || 'monthly',
    bank_details:  (formData.get('bank_details') as string) || null,
    status:        'active',
  })
  if (error) throw new Error(error.message)
  revalidatePath('/staff')
  revalidatePath('/staff/leave')
  revalidatePath('/salaries')
}

export async function updateStaff(id: string, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await supabase.from('staff').update({
    full_name:     formData.get('full_name') as string,
    role:          formData.get('role') as string,
    phone:         (formData.get('phone') as string) || null,
    address:       (formData.get('address') as string) || null,
    start_date:    (formData.get('start_date') as string) || null,
    salary_amount: formData.get('salary_amount') ? Number(formData.get('salary_amount')) : 0,
    salary_cycle:  (formData.get('salary_cycle') as string) || 'monthly',
    bank_details:  (formData.get('bank_details') as string) || null,
  }).eq('id', id)

  revalidatePath('/staff')
  revalidatePath('/salaries')
  redirect('/staff')
}

export async function setStaffInactive(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('staff').update({ status: 'inactive' }).eq('id', id)
  revalidatePath('/staff')
}
