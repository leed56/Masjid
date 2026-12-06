'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { assertNotDemo } from '@/lib/demo-guard'
import { seedDefaultFunds } from '@/lib/seed-funds'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

async function assertBranchOwner(admin: ReturnType<typeof createAdminClient>, userId: string, branchId: string) {
  const { data: branch } = await admin
    .from('masjids')
    .select('id, parent_masjid_id')
    .eq('id', branchId)
    .not('parent_masjid_id', 'is', null)
    .maybeSingle()

  if (!branch?.parent_masjid_id) {
    throw new Error('Branch not found')
  }

  const { data: link } = await admin
    .from('masjid_users')
    .select('role')
    .eq('masjid_id', branch.parent_masjid_id)
    .eq('user_id', userId)
    .eq('status', 'active')
    .maybeSingle()

  if (!link || !['masjid_admin', 'secretary', 'treasurer'].includes(link.role)) {
    throw new Error('Forbidden: only the head-masjid admin can manage this branch')
  }
}

// Create a branch under the currently-active (parent) masjid and link the
// parent's admins so they manage it from the same login.
export async function createBranch(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  assertNotDemo(user.email, 'Creating branches')

  const admin = createAdminClient()

  // The active masjid is the parent. If it's itself a branch, attach to its head.
  const activeId = await getActiveMasjidId()
  const { data: activeMasjid } = await admin.from('masjids').select('id, parent_masjid_id').eq('id', activeId).maybeSingle()
  if (!activeMasjid) redirect('/settings/branches?error=' + encodeURIComponent('No parent masjid selected'))
  const parentId = activeMasjid!.parent_masjid_id ?? activeMasjid!.id

  // Only a parent admin may add branches
  const { data: link } = await admin.from('masjid_users')
    .select('role').eq('masjid_id', parentId).eq('user_id', user.id).eq('status', 'active').maybeSingle()
  if (!link || !['masjid_admin', 'secretary', 'treasurer'].includes(link.role)) {
    redirect('/settings/branches?error=' + encodeURIComponent('Only the head-masjid admin can add branches'))
  }

  // 1. Create the branch masjid
  const { data: branch, error } = await admin.from('masjids').insert({
    name:             formData.get('name') as string,
    type:             (formData.get('type') as string) || 'masjid',
    parent_masjid_id: parentId,
    district:         (formData.get('district') as string) || null,
    city:             (formData.get('city') as string) || null,
    status:           'active',
    profile_complete: false,
    setup_step:       1,
  }).select('id').single()
  if (error) redirect('/settings/branches?error=' + encodeURIComponent(error.message))

  // 2. Copy the parent's privileged users into the branch
  const { data: parentUsers } = await admin.from('masjid_users')
    .select('user_id, role').eq('masjid_id', parentId).eq('status', 'active')
    .in('role', ['masjid_admin', 'secretary', 'treasurer'])

  if (parentUsers?.length) {
    await admin.from('masjid_users').insert(
      parentUsers.map(u => ({ masjid_id: branch!.id, user_id: u.user_id, role: u.role, status: 'active' }))
    )
  }

  // 3. Mirror the parent's subscription so the family is billed as one
  const { data: parentSub } = await admin.from('subscriptions')
    .select('plan, status, starts_at, expires_at').eq('masjid_id', parentId).maybeSingle()
  if (parentSub) {
    await admin.from('subscriptions').insert({
      masjid_id: branch!.id, plan: parentSub.plan, status: parentSub.status,
      starts_at: parentSub.starts_at, expires_at: parentSub.expires_at,
    })
  }

  // 4. Seed default funds so the branch can take payments/expenses immediately
  await seedDefaultFunds(admin, branch!.id)

  revalidatePath('/settings/branches')
  revalidatePath('/', 'layout')
  redirect('/settings/branches')
}

export async function renameBranch(id: string, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  assertNotDemo(user.email, 'Renaming branches')
  const name = (formData.get('name') as string)?.trim()
  if (!name) throw new Error('Branch name is required')
  const admin = createAdminClient()
  await assertBranchOwner(admin, user.id, id)
  await admin.from('masjids').update({ name }).eq('id', id).not('parent_masjid_id', 'is', null)
  revalidatePath('/settings/branches')
  revalidatePath('/', 'layout')
}

export async function deactivateBranch(id: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  assertNotDemo(user.email, 'Deactivating branches')
  const admin = createAdminClient()
  await assertBranchOwner(admin, user.id, id)
  // Only branches (never a head masjid) can be deactivated here
  await admin.from('masjids').update({ status: 'inactive' }).eq('id', id).not('parent_masjid_id', 'is', null)
  revalidatePath('/settings/branches')
  revalidatePath('/', 'layout')
}
