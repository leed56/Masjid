'use server'

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { getMyMasjids } from '@/lib/masjid-scope'
import { ACTIVE_MASJID_COOKIE } from '@/lib/active-masjid'

/** Switch the active masjid/branch (validates the user belongs to it). */
export async function setActiveMasjid(formData: FormData): Promise<void> {
  const id = formData.get('masjid_id') as string
  const { data } = await getMyMasjids('id')
  if ((data ?? []).some((m: any) => m.id === id)) {
    ;(await cookies()).set(ACTIVE_MASJID_COOKIE, id, {
      path: '/', httpOnly: false, sameSite: 'lax', maxAge: 60 * 60 * 24 * 365,
    })
    revalidatePath('/', 'layout')
  }
}
