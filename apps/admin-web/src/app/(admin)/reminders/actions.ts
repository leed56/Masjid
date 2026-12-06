'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export async function markReminderSent(feeId: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: fee } = await supabase
    .from('member_monthly_fees').select('reminder_count').eq('id', feeId).single()

  await supabase.from('member_monthly_fees').update({
    reminder_sent_at: new Date().toISOString(),
    reminder_count:   (fee?.reminder_count ?? 0) + 1,
  }).eq('id', feeId)

  revalidatePath('/reminders')
}

export async function markAllRemindersSent(feeIds: string[]) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const now = new Date().toISOString()

  const { data: fees } = await supabase
    .from('member_monthly_fees').select('id, reminder_count').in('id', feeIds)

  const countMap: Record<string, number> = {}
  for (const f of fees ?? []) countMap[f.id] = f.reminder_count ?? 0

  await Promise.all(feeIds.map(id =>
    supabase.from('member_monthly_fees').update({
      reminder_sent_at: now,
      reminder_count:   (countMap[id] ?? 0) + 1,
    }).eq('id', id)
  ))

  revalidatePath('/reminders')
}
