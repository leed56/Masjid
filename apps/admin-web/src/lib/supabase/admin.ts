import { createClient } from '@supabase/supabase-js'

// URL is public; the service-role key is secret and MUST come from the environment.
const SUPABASE_URL = 'https://htvaporsitmqrpufhvzs.supabase.co'

const url = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL ?? SUPABASE_URL).replace(/^﻿/, '').trim()
const key = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? '').replace(/^﻿/, '').trim()

// Service-role client — server-side ONLY, never import in client components
export function createAdminClient() {
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } })
}
