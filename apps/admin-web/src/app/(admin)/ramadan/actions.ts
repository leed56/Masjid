'use server'

import { createClient } from '@/lib/supabase/server'
import { pushToMasjid } from '@/lib/push'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

const SP_LABEL: Record<string, string> = {
  laylatul_qadr: '27th Night Program',
  eid_fitr:      'Eid al-Fitr Prayer',
  eid_adha:      'Eid al-Adha Prayer',
  other:         'Special Program',
}

export async function createRamadanProgram(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await supabase.from('ramadan_programs').insert({
    masjid_id:           formData.get('masjid_id') as string,
    hijri_year:          Number(formData.get('hijri_year')),
    gregorian_year:      Number(formData.get('gregorian_year')),
    iftar_time:          formData.get('iftar_time') as string || null,
    sehri_time:          formData.get('sehri_time') as string || null,
    tarawih_time:        formData.get('tarawih_time') as string || null,
    imam_name:           formData.get('imam_name') as string || null,
    hafiz_name:          formData.get('hafiz_name') as string || null,
    daily_ifthar_budget: formData.get('daily_ifthar_budget') ? Number(formData.get('daily_ifthar_budget')) : null,
    notes:               formData.get('notes') as string || null,
  })

  revalidatePath('/ramadan')
  redirect('/ramadan')
}

export async function updateRamadanProgram(programId: string, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  await supabase.from('ramadan_programs').update({
    iftar_time:          formData.get('iftar_time') as string || null,
    sehri_time:          formData.get('sehri_time') as string || null,
    tarawih_time:        formData.get('tarawih_time') as string || null,
    imam_name:           formData.get('imam_name') as string || null,
    hafiz_name:          formData.get('hafiz_name') as string || null,
    daily_ifthar_budget: formData.get('daily_ifthar_budget') ? Number(formData.get('daily_ifthar_budget')) : null,
    notes:               formData.get('notes') as string || null,
  }).eq('id', programId)

  revalidatePath('/ramadan')
}

// Generalized sponsor: covers ifthar / kanji / hisbul_quran / laylatul_qadr, money or in-kind
export async function addSponsor(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const contribution_type = (formData.get('contribution_type') as string) || 'money'

  await supabase.from('ramadan_ifthar_sponsors').insert({
    masjid_id:         formData.get('masjid_id') as string,
    program_id:        formData.get('program_id') as string || null,
    category:          (formData.get('category') as string) || 'ifthar',
    contribution_type,
    sponsor_name:      formData.get('sponsor_name') as string,
    phone:             formData.get('phone') as string || null,
    date:              formData.get('date') as string,
    amount:            contribution_type === 'money' && formData.get('amount') ? Number(formData.get('amount')) : null,
    item_description:  contribution_type === 'in_kind' ? (formData.get('item_description') as string || null) : null,
    quantity:          contribution_type === 'in_kind' ? (formData.get('quantity') as string || null) : null,
    is_confirmed:      formData.get('is_confirmed') === 'true',
    notes:             formData.get('notes') as string || null,
  })

  revalidatePath('/ramadan')
}

// Backwards-compatible alias
export const addIftharSponsor = addSponsor

export async function deleteSponsor(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('ramadan_ifthar_sponsors').delete().eq('id', id)
  revalidatePath('/ramadan')
}

export async function toggleSponsorConfirmed(id: string, confirmed: boolean) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('ramadan_ifthar_sponsors').update({ is_confirmed: confirmed }).eq('id', id)
  revalidatePath('/ramadan')
}

export async function addSpecialProgram(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id  = formData.get('masjid_id') as string
  const type       = (formData.get('type') as string) || 'laylatul_qadr'
  const title      = formData.get('title') as string || null
  const event_date = formData.get('event_date') as string || null
  const start_time = formData.get('start_time') as string || null
  const moulavi    = formData.get('khateeb_name') as string || null
  const location   = formData.get('location') as string || null
  const notes      = formData.get('notes') as string || null

  const { data: sp } = await supabase.from('ramadan_special_programs').insert({
    masjid_id,
    program_id:     formData.get('program_id') as string || null,
    gregorian_year: formData.get('gregorian_year') ? Number(formData.get('gregorian_year')) : null,
    type,
    title,
    event_date,
    start_time,
    khateeb_name:   moulavi,
    imam_name:      formData.get('imam_name') as string || null,
    location,
    notes,
  }).select('id').single()

  // Optionally announce to members (in-app announcement + push)
  if (formData.get('notify') === 'true') {
    const heading = title || SP_LABEL[type] || 'Special Program'
    const parts = [
      event_date ? new Date(event_date).toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long' }) : null,
      start_time ? `at ${start_time.slice(0, 5)}` : null,
      location ? `· ${location}` : null,
      moulavi ? `· Moulavi: ${moulavi}` : null,
    ].filter(Boolean)
    const body = parts.join(' ') + (notes ? ` — ${notes}` : '')

    await supabase.from('announcements').insert({
      masjid_id, category: 'ramadan', title: heading, body,
      audience: 'all_members', priority: 'normal',
      publish_at: new Date().toISOString(), status: 'published', created_by: user.id,
    })
    await pushToMasjid(masjid_id, heading, body, { deep_link: `masjidhub://ramadan/${sp?.id ?? ''}`, category: 'ramadan' })
  }

  revalidatePath('/ramadan')
}

export async function deleteSpecialProgram(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('ramadan_special_programs').delete().eq('id', id)
  revalidatePath('/ramadan')
}
