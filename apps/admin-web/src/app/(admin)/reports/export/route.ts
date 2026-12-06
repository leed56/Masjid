import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { formatDate, getCurrentYearMonth, getMonthDateRange } from '@masjidhub/utils'
import { MONTH_NAMES } from '@masjidhub/config'

const ALLOWED_REPORTS = new Set(['collection', 'unpaid', 'funds', 'expenses', 'salaries'])

function sanitizeCsvCell(v: string): string {
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return `"${safe.replace(/"/g, '""')}"`
}

function unwrap<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null
  return Array.isArray(val) ? (val[0] ?? null) : val
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const current   = getCurrentYearMonth()
  const rawReport = searchParams.get('report') ?? 'collection'
  const report    = ALLOWED_REPORTS.has(rawReport) ? rawReport : 'collection'
  const year      = Number(searchParams.get('year')  ?? current.year)
  const month     = Math.min(12, Math.max(1, Number(searchParams.get('month') ?? current.month)))

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return new NextResponse('Unauthorized', { status: 401 })

  const masjid_id = (searchParams.get('masjid_id') || (await getActiveMasjidId()) || '').trim()
  if (!masjid_id) return new NextResponse('masjid_id is required', { status: 400 })

  const { start, end } = getMonthDateRange(year, month)
  const monthLabel = `${MONTH_NAMES[month - 1] ?? month}-${year}`

  let headers: string[] = []
  let rows:    string[][] = []

  if (report === 'collection') {
    const { data } = await supabase
      .from('payments')
      .select('amount, method, payment_date, members(full_name, member_code)')
      .eq('masjid_id', masjid_id)
      .eq('status', 'approved')
      .gte('payment_date', start)
      .lte('payment_date', end)
      .order('payment_date', { ascending: false })

    headers = ['Member', 'Member Code', 'Date', 'Method', 'Amount (LKR)']
    rows = (data ?? []).map(r => {
      const m = unwrap<{ full_name: string; member_code: string }>(r.members as any)
      return [m?.full_name ?? '', m?.member_code ?? '', formatDate(r.payment_date), r.method, String(r.amount)]
    })
  }

  if (report === 'unpaid') {
    const { data } = await supabase
      .from('member_monthly_fees')
      .select('amount_due, amount_paid, status, members(full_name, member_code, phone)')
      .eq('masjid_id', masjid_id)
      .in('status', ['unpaid', 'partially_paid', 'overdue'])
      .eq('year', year)
      .eq('month', month)

    headers = ['Member', 'Member Code', 'Phone', 'Balance Due (LKR)', 'Status']
    rows = (data ?? []).map(r => {
      const m = unwrap<{ full_name: string; member_code: string; phone: string }>(r.members as any)
      const bal = Math.max(0, Number(r.amount_due ?? 0) - Number(r.amount_paid ?? 0))
      return [m?.full_name ?? '', m?.member_code ?? '', m?.phone ?? '', String(bal), r.status]
    })
  }

  if (report === 'funds') {
    const { data } = await supabase
      .from('funds')
      .select('name, type, current_balance, is_restricted, status')
      .eq('masjid_id', masjid_id)
      .order('current_balance', { ascending: false })

    headers = ['Fund', 'Type', 'Restricted', 'Status', 'Balance (LKR)']
    rows = (data ?? []).map(f => [f.name, f.type.replace(/_/g, ' '), f.is_restricted ? 'Yes' : 'No', f.status, String(f.current_balance)])
  }

  if (report === 'expenses') {
    const { data } = await supabase
      .from('expenses')
      .select('amount, category, expense_date, paid_to, method, funds(name)')
      .eq('masjid_id', masjid_id)
      .in('status', ['approved', 'paid'])
      .is('deleted_at', null)
      .gte('expense_date', start)
      .lte('expense_date', end)

    headers = ['Date', 'Category', 'Fund', 'Paid To', 'Method', 'Amount (LKR)']
    rows = (data ?? []).map(r => {
      const f = unwrap<{ name: string }>(r.funds as any)
      return [formatDate(r.expense_date), r.category.replace(/_/g, ' '), f?.name ?? '', r.paid_to ?? '', r.method ?? '', String(r.amount)]
    })
  }

  if (report === 'salaries') {
    const { data } = await supabase
      .from('staff_salaries')
      .select('basic_salary, allowance, advance_deduction, bonus, net_paid, paid_date, staff(full_name, role)')
      .eq('masjid_id', masjid_id)
      .eq('paid', true)
      .eq('year', year)
      .eq('month', month)

    headers = ['Staff', 'Role', 'Basic (LKR)', 'Allowance', 'Deduction', 'Bonus', 'Net Paid (LKR)', 'Paid Date']
    rows = (data ?? []).map(r => {
      const s = unwrap<{ full_name: string; role: string }>(r.staff as any)
      return [s?.full_name ?? '', s?.role?.replace(/_/g, ' ') ?? '', String(r.basic_salary), String(r.allowance ?? 0), String(r.advance_deduction ?? 0), String(r.bonus ?? 0), String(r.net_paid), formatDate(r.paid_date)]
    })
  }

  const csv = [
    headers.map(sanitizeCsvCell).join(','),
    ...rows.map(r => r.map(sanitizeCsvCell).join(',')),
  ].join('\r\n')

  const filename = `masjidhub-${report}-${report === 'funds' ? 'all' : monthLabel}.csv`

  return new NextResponse(csv, {
    headers: {
      'Content-Type':        'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
