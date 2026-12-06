import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

const SUPABASE_URL  = 'https://htvaporsitmqrpufhvzs.supabase.co'
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0dmFwb3JzaXRtcXJwdWZodnpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyMDA3NjEsImV4cCI6MjA5Nzc3Njc2MX0.qBMruR0DB1RH38q5AOQ6kO3sbHo72LiWU5vO4NaRz9E'

const url  = (process.env.NEXT_PUBLIC_SUPABASE_URL      ?? SUPABASE_URL).replace(/^﻿/, '')
const anon = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? SUPABASE_ANON).replace(/^﻿/, '')

const PUBLIC_PATHS = ['/login', '/portal', '/demo']
const SUPER_ADMIN  = '/super-admin'
const SETUP_PATH   = '/setup'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll() { return request.cookies.getAll() },
      setAll(cookiesToSet: { name: string; value: string; options?: any }[]) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        )
      },
    },
  })

  const { data: { user } } = await supabase.auth.getUser()
  const pathname = request.nextUrl.pathname

  // Not logged in → /login
  if (!user && !PUBLIC_PATHS.some(p => pathname.startsWith(p))) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  // Logged in on /login → /dashboard
  if (user && pathname === '/login') {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/dashboard'
    return NextResponse.redirect(redirectUrl)
  }

  return supabaseResponse
}
