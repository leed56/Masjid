import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Seed the two funds every masjid needs so Payments / Collections / Expenses
 * (which require a fund) work immediately on a fresh masjid or branch.
 * Idempotent — does nothing if the masjid already has funds.
 */
export async function seedDefaultFunds(client: SupabaseClient, masjidId: string) {
  const { count } = await client
    .from('funds')
    .select('id', { count: 'exact', head: true })
    .eq('masjid_id', masjidId)
  if (count && count > 0) return

  await client.from('funds').insert([
    { masjid_id: masjidId, name: 'General Fund',            type: 'general_donation' },
    { masjid_id: masjidId, name: 'Monthly Membership Fees', type: 'monthly_fee' },
  ])
}
