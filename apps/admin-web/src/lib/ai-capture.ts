'use server'

import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { isDemoEmail } from '@/lib/demo-guard'
import { revalidatePath } from 'next/cache'

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_BASE64_CHARS = 7_000_000 // ~5 MB binary

export interface CapturedMember {
  full_name: string
  phone?: string
  area?: string
  monthly_fee?: number
  nic?: string
  address?: string
}

const EXTRACT_PROMPT = `You are digitising a masjid's member register. The image is a page from a
hand-written member book, a printed list, or a spreadsheet/Excel screenshot.

Extract every member row you can read. Return ONLY a JSON array (no prose, no markdown fences) of objects:
[{"full_name": string, "phone": string|null, "area": string|null, "monthly_fee": number|null, "nic": string|null, "address": string|null}]

Rules:
- Include a row only if it has at least a readable name.
- phone: digits only as written (keep leading 0).
- monthly_fee: numeric amount if a monthly fee/subscription column exists, else null.
- area: the road/block/zone/area column if present.
- If a value is unreadable or absent, use null.
- Do not invent data. Return [] if you see no member rows.`

/** Send an image to Claude vision and get back structured member rows. */
export async function extractMembersFromImage(
  base64: string, mimeType: string,
): Promise<{ rows?: CapturedMember[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in.' }
  if (isDemoEmail(user.email)) return { error: 'AI extraction is disabled in Demo Mode.' }

  const mid = await getActiveMasjidId()
  if (!mid) return { error: 'No active masjid selected.' }

  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    return { error: 'Unsupported image type. Please upload JPEG, PNG, or WebP.' }
  }
  if (!base64 || base64.length > MAX_BASE64_CHARS) {
    return { error: 'Image is too large (max 5 MB).' }
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    return { error: 'AI is not configured yet. Ask the platform admin to set the ANTHROPIC_API_KEY.' }
  }
  try {
    const ai = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
    const msg = await ai.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 4096,
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: mimeType as any, data: base64 } },
          { type: 'text', text: EXTRACT_PROMPT },
        ],
      }],
    })
    const text = msg.content.filter(c => c.type === 'text').map(c => (c as any).text).join('').trim()
    const jsonStart = text.indexOf('[')
    const jsonEnd   = text.lastIndexOf(']')
    if (jsonStart === -1 || jsonEnd === -1) return { rows: [] }
    const rows = JSON.parse(text.slice(jsonStart, jsonEnd + 1)) as CapturedMember[]
    return { rows: rows.filter(r => r && typeof r.full_name === 'string' && r.full_name.trim()) }
  } catch (e: any) {
    return { error: e?.message ?? 'Could not read the image. Try a clearer photo.' }
  }
}

/** Bulk-insert reviewed rows into the active masjid as members. */
export async function importCapturedMembers(
  rows: CapturedMember[],
): Promise<{ imported?: number; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }

  const masjid_id = await getActiveMasjidId()
  if (!masjid_id) return { error: 'No masjid selected' }

  // Area name → id map for this masjid
  const { data: areas } = await supabase.from('masjid_areas').select('id, name, sort_order').eq('masjid_id', masjid_id)
  const areaByName: Record<string, string> = {}
  let maxSort = 0
  for (const a of areas ?? []) {
    areaByName[a.name.trim().toLowerCase()] = a.id
    if ((a.sort_order ?? 0) > maxSort) maxSort = a.sort_order ?? 0
  }

  // Auto-create any road/area the admin named that doesn't exist yet
  const newAreaNames = Array.from(new Set(
    rows.map(r => r.area?.trim()).filter((n): n is string => !!n && !areaByName[n.toLowerCase()]),
  ))
  if (newAreaNames.length > 0) {
    const { data: created } = await supabase
      .from('masjid_areas')
      .insert(newAreaNames.map(name => ({ masjid_id, name, sort_order: ++maxSort })))
      .select('id, name')
    for (const a of created ?? []) areaByName[a.name.trim().toLowerCase()] = a.id
  }

  // Next member-code sequence
  const { data: codes } = await supabase.from('members').select('member_code').eq('masjid_id', masjid_id)
  let maxNum = (codes ?? []).reduce((mx, c) => {
    const n = parseInt(String(c.member_code).replace(/\D/g, ''), 10)
    return Number.isFinite(n) && n > mx ? n : mx
  }, 0)

  const today = new Date().toISOString().split('T')[0]
  const payload = rows
    .filter(r => r.full_name?.trim())
    .map(r => ({
      masjid_id,
      member_code:        `M-${String(++maxNum).padStart(4, '0')}`,
      full_name:          r.full_name.trim(),
      phone:              r.phone?.toString().trim() || null,
      area_id:            r.area ? (areaByName[r.area.trim().toLowerCase()] ?? null) : null,
      area:               r.area?.trim() || null,
      monthly_fee_amount: Number(r.monthly_fee) > 0 ? Number(r.monthly_fee) : 0,
      fee_category:       'standard',
      nic:                r.nic?.toString().trim() || null,
      address:            r.address?.trim() || null,
      registered_date:    today,
      status:             'active',
    }))

  if (payload.length === 0) return { imported: 0 }

  const { error } = await supabase.from('members').insert(payload)
  if (error) return { error: error.message }

  revalidatePath('/members')
  return { imported: payload.length }
}
