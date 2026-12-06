import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const SUPABASE_URL  = 'https://htvaporsitmqrpufhvzs.supabase.co'
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0dmFwb3JzaXRtcXJwdWZodnpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyMDA3NjEsImV4cCI6MjA5Nzc3Njc2MX0.qBMruR0DB1RH38q5AOQ6kO3sbHo72LiWU5vO4NaRz9E'

const url  = (process.env.NEXT_PUBLIC_SUPABASE_URL      ?? SUPABASE_URL).replace(/^\uFEFF/, '')
const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? SUPABASE_ANON).replace(/^\uFEFF/, '')

// One-click passwordless entry into the Masjid Al-Noor demo.
export async function GET(request: NextRequest) {
  const response = NextResponse.redirect(new URL('/dashboard', request.url))
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() { return request.cookies.getAll() },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  const { error } = await supabase.auth.signInWithPassword({ email: 'admin@noor.lk', password: '123456' })
  if (error) return NextResponse.redirect(new URL('/demo?error=1', request.url))
  return response
}
