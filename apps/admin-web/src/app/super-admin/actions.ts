'use server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { seedDefaultFunds } from '@/lib/seed-funds'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

async function assertSuperAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient()
  const { data } = await admin.from('super_admins').select('id').eq('id', user.id).single()
  if (!data) redirect('/dashboard')
  return user
}

export async function createMasjidAccount(formData: FormData) {
  await assertSuperAdmin()
  const admin = createAdminClient()

  const email    = formData.get('email') as string
  const password = formData.get('password') as string
  const name     = formData.get('masjid_name') as string
  const type     = formData.get('masjid_type') as string

  // 1. Create auth user (admin API — bypasses email confirmation)
  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { masjid_name: name, role: 'masjid_admin' },
  })
  if (authError) {
    // Surface a readable message on the form instead of a 500 page
    const msg = /already|registered|exists/i.test(authError.message)
      ? `An account with ${email} already exists. Use a different email.`
      : authError.message
    redirect(`/super-admin/create?error=${encodeURIComponent(msg)}`)
  }

  const userId = authData.user.id

  // 2. Create masjid record (roll back the auth user if this fails)
  const { data: masjid, error: masjidError } = await admin.from('masjids').insert({
    name,
    type,
    status:           'active',
    profile_complete: false,
    setup_step:       1,
    created_by_admin: userId,
  }).select().single()
  if (masjidError) {
    await admin.auth.admin.deleteUser(userId)
    throw new Error(masjidError.message)
  }

  // 3. Link user to masjid as masjid_admin
  await admin.from('masjid_users').insert({
    masjid_id: masjid.id,
    user_id:   userId,
    role:      'masjid_admin',
    status:    'active',
  })

  // 4. Create a 30-day full-Pro trial. The clock starts on the masjid's FIRST login
  //    (trial_pending), not on creation — see ensureTrialStarted().
  const now = new Date()
  await admin.from('subscriptions').insert({
    masjid_id:     masjid.id,
    plan:          'pro',
    status:        'trialing',
    trial_pending: true,
    starts_at:     now.toISOString(),   // placeholder until first login
    expires_at:    now.toISOString(),   // placeholder until first login
  })

  // 5. Seed default funds so Payments/Collections/Expenses work immediately
  await seedDefaultFunds(admin, masjid.id)

  revalidatePath('/super-admin')
  redirect('/super-admin')
}

// Record an upfront payment of N months. Extends the expiry from whichever is
// later (today or current expiry) so paid time is never lost, and clears any
// trial/expired state → the masjid's payment-due reminder disappears.
export async function recordPayment(masjid_id: string, formData: FormData) {
  await assertSuperAdmin()
  const admin = createAdminClient()

  const months = parseInt(formData.get('months') as string, 10)
  if (!months || months < 1) {
    redirect(`/super-admin/${masjid_id}?error=${encodeURIComponent('Choose how many months were paid')}`)
  }

  const { data: sub } = await admin.from('subscriptions').select('id, expires_at').eq('masjid_id', masjid_id).maybeSingle()
  const now  = new Date()
  const base = sub?.expires_at && new Date(sub.expires_at) > now ? new Date(sub.expires_at) : now
  base.setMonth(base.getMonth() + months)

  if (sub) {
    await admin.from('subscriptions').update({
      expires_at: base.toISOString(), status: 'active', plan: 'pro', trial_pending: false,
    }).eq('id', sub.id)
  } else {
    await admin.from('subscriptions').insert({
      masjid_id, plan: 'pro', status: 'active', starts_at: now.toISOString(), expires_at: base.toISOString(),
    })
  }

  revalidatePath(`/super-admin/${masjid_id}`)
  revalidatePath('/super-admin')
  redirect(`/super-admin/${masjid_id}?ok=${encodeURIComponent(`Payment recorded — paid until ${base.toISOString().split('T')[0]} (+${months} month${months > 1 ? 's' : ''})`)}`)
}

// Reset the Masjid Al-Noor public demo to its clean, fully-populated state.
export async function resetDemoMasjid(masjid_id: string) {
  await assertSuperAdmin()
  const admin = createAdminClient()
  const { error } = await admin.rpc('seed_noor_demo')
  const msg = error ? `Reset failed: ${error.message}` : 'Demo data reset to clean state ✓'
  revalidatePath(`/super-admin/${masjid_id}`)
  redirect(`/super-admin/${masjid_id}?${error ? 'error' : 'ok'}=${encodeURIComponent(msg)}`)
}

export async function updateMasjid(masjid_id: string, formData: FormData) {
  await assertSuperAdmin()
  const admin = createAdminClient()

  await admin.from('masjids').update({
    name:     formData.get('name') as string,
    type:     formData.get('type') as string,
    status:   formData.get('status') as string,
    district: (formData.get('district') as string) || null,
    city:     (formData.get('city') as string) || null,
    address:  (formData.get('address') as string) || null,
    phone:    (formData.get('phone') as string) || null,
    email:    (formData.get('email') as string) || null,
  }).eq('id', masjid_id)

  // Update the linked subscription's plan / status / expiry
  const plan   = formData.get('plan') as string
  const subStatus = formData.get('sub_status') as string
  const expires = formData.get('expires_at') as string
  if (plan) {
    await admin.from('subscriptions').update({
      plan,
      status:     subStatus || 'active',
      expires_at: expires ? new Date(expires).toISOString() : undefined,
    }).eq('masjid_id', masjid_id)
  }

  revalidatePath('/super-admin')
  redirect('/super-admin')
}

export async function resetMasjidAdminPassword(masjid_id: string, formData: FormData) {
  await assertSuperAdmin()
  const admin = createAdminClient()
  const newPassword = formData.get('new_password') as string
  if (!newPassword || newPassword.length < 6) {
    redirect(`/super-admin/${masjid_id}?error=${encodeURIComponent('Password must be at least 6 characters')}`)
  }

  // Find the masjid_admin user for this masjid
  const { data: link } = await admin.from('masjid_users').select('user_id').eq('masjid_id', masjid_id).eq('role', 'masjid_admin').maybeSingle()
  if (!link) redirect(`/super-admin/${masjid_id}?error=${encodeURIComponent('No admin user linked to this masjid')}`)

  await admin.auth.admin.updateUserById(link!.user_id, { password: newPassword })
  redirect(`/super-admin/${masjid_id}?ok=${encodeURIComponent('Password updated')}`)
}

export async function suspendMasjid(masjid_id: string) {
  await assertSuperAdmin()
  const admin = createAdminClient()
  await admin.from('masjids').update({ status: 'suspended' }).eq('id', masjid_id)
  revalidatePath('/super-admin')
}

export async function activateMasjid(masjid_id: string) {
  await assertSuperAdmin()
  const admin = createAdminClient()
  await admin.from('masjids').update({ status: 'active' }).eq('id', masjid_id)
  revalidatePath('/super-admin')
}

export async function resetPassword(email: string, newPassword: string) {
  await assertSuperAdmin()
  const admin = createAdminClient()

  const { data: users } = await admin.auth.admin.listUsers()
  const user = users.users.find(u => u.email === email)
  if (!user) throw new Error('User not found')

  await admin.auth.admin.updateUserById(user.id, { password: newPassword })
  revalidatePath('/super-admin')
}
