'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { assertNotDemo } from '@/lib/demo-guard'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

async function requireReminderAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  assertNotDemo(user.email, 'Email reminder management')

  const masjidId = await getActiveMasjidId()
  if (!masjidId) throw new Error('No active masjid selected')

  const admin = createAdminClient()
  const { data: link } = await admin
    .from('masjid_users')
    .select('role')
    .eq('masjid_id', masjidId)
    .eq('user_id', user.id)
    .eq('status', 'active')
    .maybeSingle()

  if (!link || !['masjid_admin', 'treasurer', 'secretary'].includes(link.role)) {
    throw new Error('Forbidden: only masjid admins can manage email reminders')
  }

  return { supabase, user, masjidId }
}

export async function saveReminderSettings(formData: FormData) {
  const { supabase, masjidId } = await requireReminderAdmin()
  const apiKey = (formData.get('resend_api_key') as string) ?? ''
  const day = Math.min(28, Math.max(1, Number(formData.get('reminder_email_day') ?? 10)))

  const update: Record<string, unknown> = {
    reminder_email_enabled:   formData.get('reminder_email_enabled') === 'on',
    reminder_email_day:       day,
    reminder_email_from_name: (formData.get('reminder_email_from_name') as string)?.trim() || null,
  }

  // Only update API key if a new one was provided
  if (apiKey.trim()) update.resend_api_key_enc = apiKey.trim()

  await supabase.from('masjids').update(update).eq('id', masjidId)
  revalidatePath('/settings/reminders')
}

export async function triggerManualReminder() {
  const { masjidId } = await requireReminderAdmin()
  const supabaseUrl    = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

  // Scope strictly to the caller's verified active masjid_id
  const resp = await fetch(`${supabaseUrl}/functions/v1/send-fee-reminders`, {
    method:  'POST',
    headers: {
      'Content-Type':  'application/json',
      'Authorization': `Bearer ${serviceRoleKey}`,
    },
    body: JSON.stringify({ force: true, masjid_id: masjidId }),
  })

  const result = await resp.json()
  revalidatePath('/settings/reminders')
  return result
}
