'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

function dayCount(start: string, end: string): number {
  const s = new Date(start), e = new Date(end)
  const diff = Math.round((e.getTime() - s.getTime()) / 864e5) + 1
  return diff > 0 ? diff : 1
}

// Record a board-approved leave (no in-app approval workflow)
export async function addLeave(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const start_date = formData.get('start_date') as string
  const end_date   = formData.get('end_date') as string

  const { error } = await supabase.from('staff_leave_requests').insert({
    masjid_id:   formData.get('masjid_id') as string,
    staff_id:    formData.get('staff_id') as string,
    leave_type:  formData.get('leave_type') as string,
    start_date,
    end_date,
    days:        dayCount(start_date, end_date),
    reason:      (formData.get('reason') as string) || null,
    status:      'approved',
    reviewed_by: user.id,
    reviewed_at: new Date().toISOString(),
  })
  if (error) throw new Error(error.message)
  revalidatePath('/staff/leave')
  revalidatePath('/dashboard')
}

export async function deleteLeave(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  await supabase.from('staff_leave_requests').delete().eq('id', id)
  revalidatePath('/staff/leave')
  revalidatePath('/dashboard')
}
