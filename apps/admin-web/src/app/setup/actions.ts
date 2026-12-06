'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

// Save progress for a specific step and advance to next
export async function saveSetupStep(step: number, formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Find the masjid this user admins
  const { data: mu } = await supabase
    .from('masjid_users')
    .select('masjid_id')
    .eq('user_id', user.id)
    .eq('role', 'masjid_admin')
    .single()

  if (!mu) redirect('/login')
  const masjid_id = mu.masjid_id
  const nextStep  = step + 1
  const isLast    = step === 6

  let updates: Record<string, unknown> = {
    setup_step:       isLast ? 6 : nextStep,
    profile_complete: isLast,
  }

  if (step === 1) {
    updates = {
      ...updates,
      name:                formData.get('name') as string,
      type:                formData.get('type') as string,
      registration_number: formData.get('registration_number') as string || null,
    }
  }

  if (step === 2) {
    updates = {
      ...updates,
      district: formData.get('district') as string,
      address:  formData.get('address') as string,
      website:  formData.get('website') as string || null,
    }
  }

  if (step === 3) {
    updates = {
      ...updates,
      phone:  formData.get('phone') as string,
      mobile: formData.get('mobile') as string,
      email:  formData.get('email') as string || null,
    }
  }

  if (step === 4) {
    const admin = createAdminClient()
    const allowedImgs = new Set(['png', 'jpg', 'jpeg', 'webp'])
    const allowedLh   = new Set(['png', 'jpg', 'jpeg', 'webp', 'pdf'])
    const maxBytes    = 5 * 1024 * 1024

    // Handle logo upload
    const logoFile = formData.get('logo') as File
    if (logoFile && logoFile.size > 0) {
      if (logoFile.size > maxBytes) throw new Error('Logo is too large (max 5 MB).')
      const ext  = (logoFile.name.split('.').pop() || '').toLowerCase()
      if (!allowedImgs.has(ext)) throw new Error('Invalid logo type. Allowed: png, jpg, jpeg, webp.')
      const path = `${masjid_id}/logo.${ext}`
      const buf  = Buffer.from(await logoFile.arrayBuffer())
      const { error: upErr } = await admin.storage
        .from('masjid-logos')
        .upload(path, buf, { upsert: true, contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}` })
      if (upErr) throw new Error(`Logo upload failed: ${upErr.message}`)
      const { data: { publicUrl } } = admin.storage.from('masjid-logos').getPublicUrl(path)
      updates.logo_url = `${publicUrl}?v=${Date.now()}`
    }

    // Handle letterhead upload
    const lhFile = formData.get('letterhead') as File
    if (lhFile && lhFile.size > 0) {
      if (lhFile.size > maxBytes) throw new Error('Letterhead is too large (max 5 MB).')
      const ext  = (lhFile.name.split('.').pop() || '').toLowerCase()
      if (!allowedLh.has(ext)) throw new Error('Invalid letterhead type. Allowed: png, jpg, jpeg, webp, pdf.')
      const path = `${masjid_id}/letterhead.${ext}`
      const buf  = Buffer.from(await lhFile.arrayBuffer())
      const contentType = ext === 'pdf' ? 'application/pdf' : ext === 'jpg' ? 'image/jpeg' : `image/${ext}`
      const { error: upErr } = await admin.storage
        .from('masjid-logos')
        .upload(path, buf, { upsert: true, contentType })
      if (upErr) throw new Error(`Letterhead upload failed: ${upErr.message}`)
      const { data: { publicUrl } } = admin.storage.from('masjid-logos').getPublicUrl(path)
      updates.letterhead_url = `${publicUrl}?v=${Date.now()}`
    }
  }

  if (step === 5) {
    updates = {
      ...updates,
      bank_name:    formData.get('bank_name') as string || null,
      bank_account: formData.get('bank_account') as string || null,
      bank_branch:  formData.get('bank_branch') as string || null,
    }
  }

  if (step === 6) {
    updates = {
      ...updates,
      imam_name:        formData.get('imam_name') as string || null,
      secretary_name:   formData.get('secretary_name') as string || null,
      chairperson_name: formData.get('chairperson_name') as string || null,
    }
  }

  await supabase.from('masjids').update(updates).eq('id', masjid_id)
  revalidatePath('/setup')

  if (isLast) redirect('/dashboard')
  else redirect(`/setup?step=${nextStep}`)
}
