'use server'

import { createAdminClient } from '@/lib/supabase/admin'

export interface MemberPortalData {
  member: {
    id:                 string
    full_name:          string
    member_code:        string
    phone:              string | null
    status:             string
    monthly_fee_amount: number
    area_name:          string | null
    address:            string | null
    registered_at:      string
  }
  masjid: {
    name:     string
    address:  string | null
    phone:    string | null
    logo_url: string | null
  }
  fees: {
    id:          string
    year:        number
    month:       number
    status:      string
    amount_due:  number
    amount_paid: number
    paid_date:   string | null
    receipt_id:  string | null
    receipt_number: string | null
  }[]
  summary: {
    totalPaid:    number
    totalDue:     number
    totalUnpaid:  number
    unpaidMonths: number
    overdueMonths:number
  }
}

const lookupTimestamps: number[] = []
function checkPortalRateLimit(): boolean {
  const now = Date.now()
  while (lookupTimestamps.length && now - lookupTimestamps[0]! > 60_000) {
    lookupTimestamps.shift()
  }
  if (lookupTimestamps.length >= 30) return false
  lookupTimestamps.push(now)
  return true
}

function maskPhone(phone: string | null): string | null {
  if (!phone) return null
  const digits = phone.replace(/\D/g, '')
  if (digits.length <= 4) return '****'
  return `${'*'.repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`
}

export async function lookupMember(memberCode: string): Promise<MemberPortalData | { error: string }> {
  const cleaned = memberCode.trim()
  if (!cleaned) return { error: 'Please enter your member code.' }
  if (!/^[A-Za-z0-9\-/]{2,32}$/.test(cleaned)) {
    return { error: 'Invalid member code format. Use letters, numbers, or hyphens only.' }
  }
  if (!checkPortalRateLimit()) {
    return { error: 'Too many lookups. Please wait a minute and try again.' }
  }

  const supabase = createAdminClient()

  // Exact match (case-normalized) — never unescaped LIKE/ILIKE wildcards
  const { data: members } = await supabase
    .from('members')
    .select('id, full_name, member_code, phone, status, monthly_fee_amount, registered_date, masjid_id, masjid_areas(name), masjids(name, address, phone, logo_url)')
    .eq('member_code', cleaned.toUpperCase())
    .limit(1)

  const member = members?.[0]
  if (!member) return { error: 'Member not found. Please check your member code.' }

  const masjidData = member.masjids as any
  const areaData   = member.masjid_areas as any

  // Fetch last 24 months of fees
  const { data: fees } = await supabase
    .from('member_monthly_fees')
    .select('id, year, month, status, amount_due, amount_paid, paid_date, payment_id, payments(receipt_id, receipts!payments_receipt_fk(receipt_number))')
    .eq('member_id', member.id)
    .order('year', { ascending: false })
    .order('month', { ascending: false })
    .limit(24)

  const feeList = (fees ?? []).map(f => {
    const payment = f.payments as any
    const receipt = payment?.receipts as any
    return {
      id:             f.id,
      year:           f.year,
      month:          f.month,
      status:         f.status,
      amount_due:     f.amount_due,
      amount_paid:    f.amount_paid,
      paid_date:      f.paid_date,
      receipt_id:     payment?.receipt_id ?? null,
      receipt_number: receipt?.receipt_number ?? null,
    }
  })

  const totalPaid    = feeList.filter(f => f.status === 'paid').reduce((s, f) => s + f.amount_paid, 0)
  const totalDue     = feeList.reduce((s, f) => s + f.amount_due, 0)
  const totalUnpaid  = feeList.filter(f => ['unpaid', 'overdue', 'partially_paid'].includes(f.status)).reduce((s, f) => s + (f.amount_due - f.amount_paid), 0)
  const unpaidMonths = feeList.filter(f => f.status === 'unpaid').length
  const overdueMonths= feeList.filter(f => f.status === 'overdue').length

  return {
    member: {
      id:                 member.id,
      full_name:          member.full_name,
      member_code:        member.member_code,
      phone:              maskPhone(member.phone),
      status:             member.status,
      monthly_fee_amount: member.monthly_fee_amount,
      area_name:          areaData?.name ?? null,
      address:            null,
      registered_at:      member.registered_date,
    },
    masjid: {
      name:     masjidData?.name ?? 'Masjid',
      address:  masjidData?.address ?? null,
      phone:    masjidData?.phone ?? null,
      logo_url: masjidData?.logo_url ?? null,
    },
    fees:    feeList,
    summary: { totalPaid, totalDue, totalUnpaid, unpaidMonths, overdueMonths },
  }
}
