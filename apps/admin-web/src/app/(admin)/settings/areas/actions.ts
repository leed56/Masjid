'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function createArea(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id = formData.get('masjid_id') as string
  const name      = (formData.get('name') as string).trim()
  if (!name) return

  // Get current max sort_order
  const { data: existing } = await supabase
    .from('masjid_areas')
    .select('sort_order')
    .eq('masjid_id', masjid_id)
    .order('sort_order', { ascending: false })
    .limit(1)

  const sort_order = (existing?.[0]?.sort_order ?? 0) + 1

  await supabase.from('masjid_areas').insert({ masjid_id, name, sort_order })
  revalidatePath('/settings/areas')
}

export async function deleteArea(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Check no members assigned
  const { count } = await supabase
    .from('members')
    .select('*', { count: 'exact', head: true })
    .eq('area_id', id)

  if (count && count > 0) {
    // Don't delete — return gracefully (caller should show error)
    return { error: `${count} member(s) are assigned to this area. Reassign them first.` }
  }

  await supabase.from('masjid_areas').delete().eq('id', id)
  revalidatePath('/settings/areas')
}

export async function reorderArea(id: string, direction: 'up' | 'down', masjid_id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: areas } = await supabase
    .from('masjid_areas')
    .select('id, sort_order')
    .eq('masjid_id', masjid_id)
    .order('sort_order')

  if (!areas) return
  const idx = areas.findIndex(a => a.id === id)
  const swapIdx = direction === 'up' ? idx - 1 : idx + 1
  if (swapIdx < 0 || swapIdx >= areas.length) return

  const a = areas[idx]
  const b = areas[swapIdx]
  if (!a || !b) return

  await supabase.from('masjid_areas').update({ sort_order: b.sort_order }).eq('id', a.id)
  await supabase.from('masjid_areas').update({ sort_order: a.sort_order }).eq('id', b.id)
  revalidatePath('/settings/areas')
}
