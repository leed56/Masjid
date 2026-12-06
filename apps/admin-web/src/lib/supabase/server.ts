import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { cookies } from 'next/headers'

const SUPABASE_URL  = 'https://htvaporsitmqrpufhvzs.supabase.co'
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0dmFwb3JzaXRtcXJwdWZodnpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyMDA3NjEsImV4cCI6MjA5Nzc3Njc2MX0.qBMruR0DB1RH38q5AOQ6kO3sbHo72LiWU5vO4NaRz9E'

const url  = (process.env.NEXT_PUBLIC_SUPABASE_URL  ?? SUPABASE_URL).replace(/^\uFEFF/, '')
const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? SUPABASE_ANON).replace(/^\uFEFF/, '')

export async function createClient() {
  const cookieStore = await cookies()
  return createServerClient(url, anon, {
    cookies: {
      getAll() { return cookieStore.getAll() },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        } catch {}
      },
    },
  })
}
