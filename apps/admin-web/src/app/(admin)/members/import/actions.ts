'use server'

import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { redirect } from 'next/navigation'

export interface ParsedRow {
  row:    number
  data:   Record<string, string>
  errors: string[]
  valid:  boolean
}

export interface ImportResult {
  imported: number
  skipped:  number
  errors:   { row: number; error: string }[]
}

const REQUIRED = ['full_name', 'monthly_fee_amount', 'registered_date', 'status']
const VALID_GENDER       = ['male', 'female', '']
const VALID_FEE_CATEGORY = ['standard', 'reduced', 'exempted', 'sponsored']
const VALID_STATUS       = ['active', 'inactive', 'moved', 'deceased', 'exempted']
const VALID_WELFARE      = ['sister_under_care', 'yateem_fatherless', 'yateem_orphan', 'special_needs']

function parseCSV(text: string): string[][] {
  const rows: string[][] = []
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  for (const line of lines) {
    if (!line.trim() || line.startsWith('#')) continue
    const cells: string[] = []
    let cur = '', inQuote = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') { inQuote = !inQuote }
      else if (ch === ',' && !inQuote) { cells.push(cur.trim()); cur = '' }
      else cur += ch
    }
    cells.push(cur.trim())
    rows.push(cells)
  }
  return rows
}

export async function previewImport(formData: FormData): Promise<ParsedRow[]> {
  const file = formData.get('csv') as File
  if (!file || file.size === 0) return []

  const text   = await file.text()
  const matrix = parseCSV(text)
  if (matrix.length === 0) return []

  const headers = (matrix[0] ?? []).map(h => h.toLowerCase().trim())
  const dataRows = matrix.slice(1).filter(r => r.some(c => c.trim()))

  return dataRows.map((row, i) => {
    const data: Record<string, string> = {}
    headers.forEach((h, j) => { data[h] = (row[j] ?? '').trim() })

    const errors: string[] = []

    for (const req of REQUIRED) {
      if (!data[req]) errors.push(`${req} is required`)
    }
    if (data.gender && !VALID_GENDER.includes(data.gender))
      errors.push(`gender must be male or female`)
    if (data.fee_category && !VALID_FEE_CATEGORY.includes(data.fee_category))
      errors.push(`fee_category must be one of: ${VALID_FEE_CATEGORY.join(', ')}`)
    if (data.status && !VALID_STATUS.includes(data.status))
      errors.push(`status must be one of: ${VALID_STATUS.join(', ')}`)
    if (data.registered_date && !/^\d{4}-\d{2}-\d{2}$/.test(data.registered_date))
      errors.push(`registered_date must be YYYY-MM-DD`)
    if (data.monthly_fee_amount && isNaN(Number(data.monthly_fee_amount)))
      errors.push(`monthly_fee_amount must be a number`)
    if (data.welfare_categories) {
      const cats = data.welfare_categories.split(',').map(s => s.trim()).filter(Boolean)
      const bad  = cats.filter(c => !VALID_WELFARE.includes(c))
      if (bad.length) errors.push(`unknown welfare categories: ${bad.join(', ')}`)
    }

    return { row: i + 2, data, errors, valid: errors.length === 0 }
  })
}

export async function confirmImport(rows: ParsedRow[]): Promise<ImportResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const masjid_id = await getActiveMasjidId()
  if (!masjid_id) redirect('/login')

  // Build area name → id map
  const { data: areas } = await supabase
    .from('masjid_areas').select('id, name').eq('masjid_id', masjid_id)
  const areaMap: Record<string, string> = {}
  for (const a of areas ?? []) areaMap[a.name.toLowerCase()] = a.id

  const result: ImportResult = { imported: 0, skipped: 0, errors: [] }

  for (const r of rows.filter(r => r.valid)) {
    const d = r.data

    const area_id = d.area_name
      ? (areaMap[d.area_name.toLowerCase()] ?? null)
      : null

    const welfare_categories = d.welfare_categories
      ? d.welfare_categories.split(',').map(s => s.trim()).filter(Boolean)
      : []

    const payload = {
      masjid_id,
      member_code:          d.member_code || null,
      full_name:            d.full_name,
      gender:               d.gender || null,
      nic:                  d.nic || null,
      occupation:           d.occupation || null,
      area_id,
      house_no:             d.house_no || null,
      building_name:        d.building_name || null,
      floor_no:             d.floor_no || null,
      landmark:             d.landmark || null,
      address:              d.address || null,
      district:             d.district || null,
      phone:                d.phone || null,
      whatsapp:             d.whatsapp || null,
      email:                d.email || null,
      family_members_count: d.family_members_count ? Number(d.family_members_count) : null,
      monthly_fee_amount:   Number(d.monthly_fee_amount) || 0,
      fee_category:         d.fee_category || 'standard',
      registered_date:      d.registered_date,
      status:               d.status || 'active',
      welfare_categories,
      notes:                d.notes || null,
    }

    const { error } = await supabase.from('members').insert(payload)
    if (error) {
      result.errors.push({ row: r.row, error: error.message })
      result.skipped++
    } else {
      result.imported++
    }
  }

  result.skipped += rows.filter(r => !r.valid).length
  return result
}
