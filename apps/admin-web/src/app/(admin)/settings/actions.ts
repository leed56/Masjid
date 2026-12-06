'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { assertNotDemo } from '@/lib/demo-guard'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

const ALLOWED_IMAGE_EXTS = new Set(['png', 'jpg', 'jpeg', 'webp'])
const ALLOWED_LH_EXTS    = new Set(['png', 'jpg', 'jpeg', 'webp', 'pdf'])
const MAX_UPLOAD_BYTES   = 5 * 1024 * 1024 // 5 MB

function validateUpload(file: File, allowedExts: Set<string>, label: string): string {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(`${label} is too large (max 5 MB).`)
  }
  const ext = (file.name.split('.').pop() || '').toLowerCase()
  if (!allowedExts.has(ext)) {
    throw new Error(`Invalid ${label} file type. Allowed: ${Array.from(allowedExts).join(', ')}.`)
  }
  return ext
}

export async function saveProfile(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  assertNotDemo(user.email, 'Updating masjid profile')

  const masjid_id = await getActiveMasjidId()
  if (!masjid_id) redirect('/login')

  const admin = createAdminClient()

  // Verify caller is an active masjid_admin (or super_admin) for this masjid
  const [{ data: link }, { data: superRow }] = await Promise.all([
    admin.from('masjid_users').select('role').eq('masjid_id', masjid_id).eq('user_id', user.id).eq('status', 'active').maybeSingle(),
    admin.from('super_admins').select('id').eq('id', user.id).maybeSingle(),
  ])
  if (!superRow && (!link || !['masjid_admin', 'secretary'].includes(link.role))) {
    throw new Error('Forbidden: only masjid admins can update profile settings.')
  }

  const updates: Record<string, unknown> = {
    name:                formData.get('name') as string,
    type:                formData.get('type') as string,
    registration_number: formData.get('registration_number') || null,
    district:            formData.get('district') as string,
    address:             formData.get('address') || null,
    website:             formData.get('website') || null,
    phone:               formData.get('phone') || null,
    mobile:              formData.get('mobile') || null,
    email:               formData.get('email') || null,
    bank_name:           formData.get('bank_name') || null,
    bank_account:        formData.get('bank_account') || null,
    bank_branch:         formData.get('bank_branch') || null,
    imam_name:           formData.get('imam_name') || null,
    secretary_name:      formData.get('secretary_name') || null,
    chairperson_name:    formData.get('chairperson_name') || null,
  }

  // Logo upload (allowlisted image types, max 5 MB)
  const logoFile = formData.get('logo') as File
  if (logoFile && logoFile.size > 0) {
    const ext  = validateUpload(logoFile, ALLOWED_IMAGE_EXTS, 'Logo')
    const path = `${masjid_id}/logo.${ext}`
    const buf  = Buffer.from(await logoFile.arrayBuffer())
    const { error: upErr } = await admin.storage
      .from('masjid-logos')
      .upload(path, buf, { upsert: true, contentType: ext === 'jpg' ? 'image/jpeg' : `image/${ext}` })
    if (upErr) throw new Error(`Logo upload failed: ${upErr.message}`)
    const { data: { publicUrl } } = admin.storage.from('masjid-logos').getPublicUrl(path)
    updates.logo_url = `${publicUrl}?v=${Date.now()}`
  }

  // Letterhead upload (allowlisted image/PDF types, max 5 MB)
  const lhFile = formData.get('letterhead') as File
  if (lhFile && lhFile.size > 0) {
    const ext  = validateUpload(lhFile, ALLOWED_LH_EXTS, 'Letterhead')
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

  const { error: dbErr } = await admin.from('masjids').update(updates).eq('id', masjid_id)
  if (dbErr) throw new Error(`Failed to save profile: ${dbErr.message}`)

  revalidatePath('/', 'layout')
  revalidatePath('/settings')
  revalidatePath('/dashboard')
}
