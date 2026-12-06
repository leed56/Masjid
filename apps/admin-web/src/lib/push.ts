import { createAdminClient } from '@/lib/supabase/admin'

/**
 * Best-effort Expo push to every registered device for a masjid
 * (members + staff who installed the app). Never throws.
 */
export async function pushToMasjid(
  masjid_id: string,
  title: string,
  body: string,
  data: Record<string, unknown> = {},
): Promise<void> {
  try {
    const admin = createAdminClient()
    const { data: tokens } = await admin.from('push_tokens').select('token').eq('masjid_id', masjid_id)
    const messages = (tokens ?? [])
      .map(t => t.token as string)
      .filter(tok => typeof tok === 'string' && tok.startsWith('ExponentPushToken'))
      .map(to => ({ to, sound: 'default', title, body, data }))

    for (let i = 0; i < messages.length; i += 100) {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(messages.slice(i, i + 100)),
      }).catch(() => {})
    }
  } catch {
    // never block the caller on push failures
  }
}
