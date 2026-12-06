'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getTodayColombo } from '@masjidhub/utils'

export async function createProject(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const target_amount = Number(formData.get('target_amount'))
  if (!Number.isFinite(target_amount) || target_amount < 0) {
    throw new Error('Target amount cannot be negative')
  }

  const file = formData.get('cover_image') as File
  let cover_image_url: string | null = null
  if (file && file.size > 0) {
    const ext  = (file.name.split('.').pop() || 'jpg').toLowerCase()
    const path = `projects/${Date.now()}.${ext}`
    const { error } = await supabase.storage.from('announcement-images').upload(path, file)
    if (!error) {
      const { data: { publicUrl } } = supabase.storage.from('announcement-images').getPublicUrl(path)
      cover_image_url = publicUrl
    }
  }

  const { error } = await supabase.from('development_projects').insert({
    masjid_id:       (formData.get('masjid_id') as string)?.trim(),
    title:           (formData.get('title') as string)?.trim(),
    description:     (formData.get('description') as string) || null,
    target_amount:   Math.round(target_amount * 100) / 100,
    fund_id:         (formData.get('fund_id') as string) || null,
    start_date:      (formData.get('start_date') as string) || null,
    target_date:     (formData.get('target_date') as string) || null,
    cover_image_url,
    created_by:      user.id,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/projects')
  redirect('/projects')
}

export async function addDonation(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const project_id = (formData.get('project_id') as string)?.trim()
  const masjid_id  = (formData.get('masjid_id') as string)?.trim()
  const amount     = Number(formData.get('amount'))
  const fund_id    = (formData.get('fund_id') as string) || null
  const donor_name = (formData.get('donor_name') as string)?.trim()

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Donation amount must be greater than zero')
  }
  if (!donor_name) {
    throw new Error('Donor name is required')
  }

  const { error } = await supabase.rpc('rpc_record_project_donation', {
    p_masjid_id:   masjid_id,
    p_project_id:  project_id,
    p_fund_id:     fund_id,
    p_donor_name:  donor_name,
    p_amount:      amount,
    p_method:      (formData.get('method') as string) || 'cash',
    p_donor_phone: (formData.get('donor_phone') as string) || null,
    p_donated_at:  (formData.get('donated_at') as string) || getTodayColombo(),
    p_notes:       (formData.get('notes') as string) || null,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/projects')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
}

export async function updateProjectStatus(id: string, status: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { error } = await supabase.from('development_projects').update({ status }).eq('id', id)
  if (error) throw new Error(error.message)
  revalidatePath('/projects')
}
