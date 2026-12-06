import { createBrowserClient } from '@supabase/ssr'

const SUPABASE_URL  = 'https://htvaporsitmqrpufhvzs.supabase.co'
const SUPABASE_ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imh0dmFwb3JzaXRtcXJwdWZodnpzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyMDA3NjEsImV4cCI6MjA5Nzc3Njc2MX0.qBMruR0DB1RH38q5AOQ6kO3sbHo72LiWU5vO4NaRz9E'

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/^﻿/, '') ?? SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.replace(/^﻿/, '') ?? SUPABASE_ANON
  )
}
