import { createClient } from '@/lib/supabase/server'
import { buildZip } from '@/lib/zip'
import { NextResponse } from 'next/server'

const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December']

function csvRow(values: (string | number | boolean | null | undefined)[]): string {
  return values.map(v => {
    if (v == null) return ''
    const s = String(v)
    return s.includes(',') || s.includes('"') || s.includes('\n')
      ? `"${s.replace(/"/g, '""')}"`
      : s
  }).join(',')
}

function csv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  return [headers.join(','), ...rows.map(csvRow)].join('\r\n')
}

export async function GET() {
  const supabase = await createClient()

  // Auth check
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { data: mu } = await supabase
    .from('masjid_users')
    .select('masjid_id, masjids(name)')
    .maybeSingle()

  if (!mu?.masjid_id) return NextResponse.json({ error: 'No masjid found' }, { status: 403 })

  const masjidId   = mu.masjid_id
  const masjidName = (mu.masjids as any)?.name ?? 'Masjid'
  const exportDate = new Date().toISOString().slice(0, 10)

  // Fetch all tables in parallel
  const [
    { data: members },
    { data: fees },
    { data: payments },
    { data: funds },
    { data: expenses },
    { data: areas },
    { data: announcements },
    { data: salaries },
  ] = await Promise.all([
    supabase.from('members')
      .select('member_code, full_name, gender, status, phone, whatsapp, email, address, district, registered_date, monthly_fee_amount, fee_category, welfare_categories, house_no, building_name, floor_no, landmark, masjid_areas(name)')
      .eq('masjid_id', masjidId)
      .order('member_code'),

    supabase.from('member_monthly_fees')
      .select('year, month, status, amount_due, amount_paid, paid_date, members(member_code, full_name)')
      .eq('masjid_id', masjidId)
      .order('year', { ascending: false })
      .order('month', { ascending: false }),

    supabase.from('payments')
      .select('payment_date, amount, method, status, notes, members(member_code, full_name), funds(name)')
      .eq('masjid_id', masjidId)
      .order('payment_date', { ascending: false }),

    supabase.from('funds')
      .select('name, type, current_balance, is_restricted, status, created_at')
      .eq('masjid_id', masjidId)
      .order('name'),

    supabase.from('expenses')
      .select('expense_date, category, amount, description, paid_to, fund_id, funds(name)')
      .eq('masjid_id', masjidId)
      .is('deleted_at', null)
      .order('expense_date', { ascending: false }),

    supabase.from('masjid_areas')
      .select('name, sort_order')
      .eq('masjid_id', masjidId)
      .order('sort_order'),

    supabase.from('announcements')
      .select('title, type, content, created_at')
      .eq('masjid_id', masjidId)
      .order('created_at', { ascending: false }),

    supabase.from('salaries')
      .select('name, role, amount, payment_date, notes')
      .eq('masjid_id', masjidId)
      .order('payment_date', { ascending: false }),
  ])

  // Build CSVs
  const membersCsv = csv(
    ['member_code','full_name','gender','status','phone','whatsapp','email',
     'area','house_no','building_name','floor_no','landmark','address','district',
     'registered_date','monthly_fee_amount','fee_category','welfare_categories'],
    (members ?? []).map(m => [
      m.member_code, m.full_name, m.gender, m.status,
      m.phone, m.whatsapp, m.email,
      (m.masjid_areas as any)?.name,
      m.house_no, m.building_name, m.floor_no, m.landmark,
      m.address, m.district, m.registered_date,
      m.monthly_fee_amount, m.fee_category,
      ((m.welfare_categories ?? []) as string[]).join(';'),
    ])
  )

  const feesCsv = csv(
    ['member_code','full_name','year','month','month_name','status','amount_due','amount_paid','paid_date'],
    (fees ?? []).map(f => {
      const m = f.members as any
      return [
        m?.member_code, m?.full_name,
        f.year, f.month, MONTH_NAMES[f.month - 1],
        f.status, f.amount_due, f.amount_paid, f.paid_date,
      ]
    })
  )

  const paymentsCsv = csv(
    ['payment_date','member_code','full_name','fund','amount','method','status','notes'],
    (payments ?? []).map(p => {
      const m = p.members as any
      const f = p.funds   as any
      return [p.payment_date, m?.member_code, m?.full_name, f?.name, p.amount, p.method, p.status, p.notes]
    })
  )

  const fundsCsv = csv(
    ['name','type','current_balance','is_restricted','status','created_at'],
    (funds ?? []).map(f => [f.name, f.type, f.current_balance, f.is_restricted, f.status, f.created_at])
  )

  const expensesCsv = csv(
    ['expense_date','category','amount','fund','description','paid_to'],
    (expenses ?? []).map(e => {
      const f = e.funds as any
      return [e.expense_date, e.category, e.amount, f?.name, e.description, e.paid_to]
    })
  )

  const areasCsv = csv(
    ['name','sort_order'],
    (areas ?? []).map(a => [a.name, a.sort_order])
  )

  const announcementsCsv = csv(
    ['title','type','created_at','content'],
    (announcements ?? []).map(a => [a.title, a.type, a.created_at, a.content])
  )

  const salariesCsv = csv(
    ['payment_date','name','role','amount','notes'],
    (salaries ?? []).map(s => [s.payment_date, s.name, s.role, s.amount, s.notes])
  )

  const readme = `MasjidHub LK — Data Export
Masjid: ${masjidName}
Export Date: ${exportDate}

Files included:
  members.csv          — All member records with welfare categories and location
  monthly_fees.csv     — Complete fee history (year/month/status/amounts)
  payments.csv         — All payment transactions
  funds.csv            — Fund accounts and current balances
  expenses.csv         — Expense records
  areas.csv            — Masjid areas / zones
  announcements.csv    — Announcements
  salaries.csv         — Salary payments

Notes:
  - welfare_categories column uses semicolon-separated values
  - All amounts are in Sri Lankan Rupees (LKR)
  - Dates are in ISO 8601 format (YYYY-MM-DD)
  - This export contains confidential member data — handle accordingly
`

  const zip = buildZip([
    { name: 'README.txt',          content: readme            },
    { name: 'members.csv',         content: membersCsv        },
    { name: 'monthly_fees.csv',    content: feesCsv           },
    { name: 'payments.csv',        content: paymentsCsv       },
    { name: 'funds.csv',           content: fundsCsv          },
    { name: 'expenses.csv',        content: expensesCsv       },
    { name: 'areas.csv',           content: areasCsv          },
    { name: 'announcements.csv',   content: announcementsCsv  },
    { name: 'salaries.csv',        content: salariesCsv       },
  ])

  const filename = `masjidhub-export-${masjidName.replace(/\s+/g, '-').toLowerCase()}-${exportDate}.zip`

  return new NextResponse(zip, {
    headers: {
      'Content-Type':        'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length':      String(zip.length),
    },
  })
}
