import { cookies } from 'next/headers'
import { getMyMasjids } from '@/lib/masjid-scope'

export const ACTIVE_MASJID_COOKIE = 'active_masjid'

export interface MasjidScope {
  masjids:  { id: string; name: string; parent_masjid_id: string | null; logo_url?: string | null }[]
  activeId: string
  isMulti:  boolean
}

/**
 * The masjids the current user manages (parent + branches), plus the currently
 * selected one. The active id comes from the `active_masjid` cookie if it points
 * to a masjid the user belongs to; otherwise the first (head) masjid.
 */
export async function getMasjidScope(): Promise<MasjidScope> {
  const { data } = await getMyMasjids('id, name, parent_masjid_id, logo_url')
  const masjids = (data ?? []) as MasjidScope['masjids']

  // Head masjids first, then branches, each alphabetical
  masjids.sort((a, b) => {
    const ap = a.parent_masjid_id ? 1 : 0, bp = b.parent_masjid_id ? 1 : 0
    return ap - bp || a.name.localeCompare(b.name)
  })

  const cookieId = (await cookies()).get(ACTIVE_MASJID_COOKIE)?.value
  const valid    = masjids.some(m => m.id === cookieId)
  const activeId = (valid ? cookieId : masjids[0]?.id) ?? ''

  return { masjids, activeId, isMulti: masjids.length > 1 }
}

/** Convenience for pages: just the active masjid id. */
export async function getActiveMasjidId(): Promise<string> {
  return (await getMasjidScope()).activeId
}
