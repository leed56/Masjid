import type { SupabaseClient } from '@supabase/supabase-js'

export const TRIAL_DAYS = 30

export type BillingState = 'trial' | 'active' | 'expired' | 'none'

export interface BillingInfo {
  state:     BillingState
  daysLeft:  number | null   // days until expiry (negative once expired)
  plan:      string | null
  expiresAt: string | null
}

type SubRow = {
  plan?: string | null
  status?: string | null
  expires_at?: string | null
  trial_pending?: boolean | null
}

/** Derive the display billing state from a subscription row. Never gates access — UI only. */
export function computeBilling(sub: SubRow | null, nowMs: number): BillingInfo {
  if (!sub) return { state: 'none', daysLeft: null, plan: null, expiresAt: null }
  const exp      = sub.expires_at ? new Date(sub.expires_at).getTime() : null
  const daysLeft = exp ? Math.ceil((exp - nowMs) / 86_400_000) : null

  let state: BillingState
  if (sub.trial_pending)               state = 'trial'        // clock starts on first login
  else if (exp && nowMs > exp)         state = 'expired'
  else if (sub.status === 'trialing')  state = 'trial'
  else                                 state = 'active'

  return { state, daysLeft, plan: sub.plan ?? null, expiresAt: sub.expires_at ?? null }
}

/**
 * Start the 30-day Pro trial the first time a masjid is actually used (first login).
 * Idempotent — only fires while trial_pending is true. Returns the (possibly updated) row.
 */
export async function ensureTrialStarted(admin: SupabaseClient, masjidId: string): Promise<SubRow | null> {
  const { data: sub } = await admin
    .from('subscriptions')
    .select('plan, status, expires_at, trial_pending')
    .eq('masjid_id', masjidId)
    .maybeSingle()
  if (!sub) return null
  if (!sub.trial_pending) return sub

  const start = new Date()
  const exp   = new Date(start)
  exp.setDate(exp.getDate() + TRIAL_DAYS)
  await admin.from('subscriptions').update({
    trial_pending: false,
    status:        'trialing',
    plan:          'pro',
    starts_at:     start.toISOString(),
    expires_at:    exp.toISOString(),
  }).eq('masjid_id', masjidId)

  return { ...sub, trial_pending: false, status: 'trialing', plan: 'pro', expires_at: exp.toISOString() }
}
