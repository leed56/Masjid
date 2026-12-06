import { cookies } from 'next/headers'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

// Move the cookie-selected active masjid to the front so every page that defaults
// to `masjids[0]` automatically follows the top-bar branch switcher.
async function activeFirst(rows: any[]): Promise<any[]> {
  if (rows.length < 2) return rows
  const activeId = (await cookies()).get('active_masjid')?.value
  if (!activeId) return rows
  const idx = rows.findIndex(r => r.id === activeId)
  if (idx > 0) { const [a] = rows.splice(idx, 1); rows.unshift(a) }
  return rows
}

/**
 * Returns the masjids the current user can act on, kept CONSISTENT with the RLS
 * that scopes the per-masjid data pages (which use the user's own client).
 *
 * - Anyone with masjid_users membership: exactly those masjid(s). This matches
 *   `get_my_role(masjid_id)` RLS, so the operational pages show real data.
 * - A super admin with NO masjid membership: all active masjids (fallback so they
 *   can still pick one). Platform-wide management lives under /super-admin, which
 *   uses the service-role client directly and is unaffected by this.
 *
 * Returns `{ data }` so it is a drop-in replacement for
 * `supabase.from('masjids').select(cols).eq('status', 'active')`.
 */
export async function getMyMasjids(columns: string = 'id, name'): Promise<{ data: any[] }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [] }

  const admin = createAdminClient()

  // Masjids the user belongs to — this is what RLS will actually allow on data pages.
  const { data: links } = await admin
    .from('masjid_users').select('masjid_id').eq('user_id', user.id).eq('status', 'active')
  const ids = (links ?? []).map((l: any) => l.masjid_id)

  if (ids.length > 0) {
    const { data } = await admin
      .from('masjids').select(columns).in('id', ids).eq('status', 'active').order('name')
    return { data: await activeFirst(data ?? []) }
  }

  // Fallback: a super admin who isn't a member of any masjid sees all active masjids.
  const { data: isSuper } = await admin.from('super_admins').select('id').eq('id', user.id).maybeSingle()
  if (isSuper) {
    const { data } = await admin.from('masjids').select(columns).eq('status', 'active').order('name')
    return { data: data ?? [] }
  }

  return { data: [] }
}
