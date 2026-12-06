import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { buildZip } from '@/lib/zip'
import { getTodayColombo } from '@masjidhub/utils'
import { NextResponse } from 'next/server'

const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December']

function csvRow(values: (string | number | boolean | null | undefined)[]): string {
  return values.map(v => {
    if (v == null) return ''
    let s = String(v)
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
    return s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')
      ? `"${s.replace(/"/g, '""')}"`
      : s
  }).join(',')
}

function csv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  return [headers.join(','), ...rows.map(csvRow)].join('\r\n')
}

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const masjidId = await getActiveMasjidId()
  if (!masjidId) return NextResponse.json({ error: 'No active masjid found' }, { status: 403 })

  const admin = createAdminClient()
  const [{ data: link }, { data: superRow }, { data: masjid }] = await Promise.all([
    admin.from('masjid_users').select('role').eq('masjid_id', masjidId).eq('user_id', user.id).eq('status', 'active').maybeSingle(),
    admin.from('super_admins').select('id').eq('id', user.id).maybeSingle(),
    admin.from('masjids').select('name').eq('id', masjidId).maybeSingle(),
  ])

  if (!superRow && (!link || !['masjid_admin', 'treasurer', 'secretary'].includes(link.role))) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const masjidName = masjid?.name ?? 'Masjid'
  const exportDate = getTodayColombo()

  const [
    { data: members },
    { data: fees },
    { data: payments },
    { data: funds },
    { data: expenses },
    { data: areas },
    { data: announcements },
    { data: salaries },
    { data: collections },
    { data: bills },
    { data: inKind },
    { data: board },
  ] = await Promise.all([
    supabase.from('members')
      .select('member_code, full_name, gender, status, phone, whatsapp, email, address, district, registered_date, monthly_fee_amount, fee_category, welfare_categories, house_no, building_name, floor_no, landmark, masjid_areas(name)')
      .eq('masjid_id', masjidId)
      .order('member_code'),

    supabase.from('member_monthly_fees')
      .select('year, month, status, amount_due, amount_paid, due_date, members(member_code, full_name)')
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
      .select('expense_date, category, amount, status, notes, paid_to, funds(name)')
      .eq('masjid_id', masjidId)
      .is('deleted_at', null)
      .order('expense_date', { ascending: false }),

    supabase.from('masjid_areas')
      .select('name, sort_order')
      .eq('masjid_id', masjidId)
      .order('sort_order'),

    supabase.from('announcements')
      .select('title, category, body, status, created_at')
      .eq('masjid_id', masjidId)
      .order('created_at', { ascending: false }),

    supabase.from('staff_salaries')
      .select('year, month, basic_salary, allowance, advance_deduction, bonus, net_paid, paid, paid_date, method, notes, staff(full_name, role)')
      .eq('masjid_id', masjidId)
      .order('year', { ascending: false })
      .order('month', { ascending: false }),

    supabase.from('collections')
      .select('collected_date, type, title, amount, donor_name, donor_phone, reference_no, notes, funds(name)')
      .eq('masjid_id', masjidId)
      .order('collected_date', { ascending: false }),

    supabase.from('bills')
      .select('utility_type, provider, account_no, billing_period, amount, due_date, paid, paid_date, notes, funds(name)')
      .eq('masjid_id', masjidId)
      .order('due_date', { ascending: false }),

    supabase.from('in_kind_donations')
      .select('received_date, category, item_name, quantity, unit, estimated_value, donor_name, condition, status, notes')
      .eq('masjid_id', masjidId)
      .order('received_date', { ascending: false }),

    supabase.from('board_members')
      .select('full_name, position, phone, email, term_start, term_end, status')
      .eq('masjid_id', masjidId)
      .order('full_name'),
  ])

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
    ['member_code','full_name','year','month','month_name','status','amount_due','amount_paid','due_date'],
    (fees ?? []).map(f => {
      const m = f.members as any
      return [
        m?.member_code, m?.full_name,
        f.year, f.month, MONTH_NAMES[f.month - 1],
        f.status, f.amount_due, f.amount_paid, f.due_date,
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
    ['expense_date','category','amount','status','fund','notes','paid_to'],
    (expenses ?? []).map(e => {
      const f = e.funds as any
      return [e.expense_date, e.category, e.amount, e.status, f?.name, e.notes, e.paid_to]
    })
  )

  const areasCsv = csv(
    ['name','sort_order'],
    (areas ?? []).map(a => [a.name, a.sort_order])
  )

  const announcementsCsv = csv(
    ['title','category','status','created_at','body'],
    (announcements ?? []).map(a => [a.title, a.category, a.status, a.created_at, a.body])
  )

  const salariesCsv = csv(
    ['year','month','staff_name','role','basic_salary','allowance','advance_deduction','bonus','net_paid','paid','paid_date','method','notes'],
    (salaries ?? []).map(s => {
      const st = s.staff as any
      return [s.year, s.month, st?.full_name, st?.role, s.basic_salary, s.allowance, s.advance_deduction, s.bonus, s.net_paid, s.paid, s.paid_date, s.method, s.notes]
    })
  )

  const collectionsCsv = csv(
    ['collected_date','type','title','amount','fund','donor_name','donor_phone','reference_no','notes'],
    (collections ?? []).map(c => [c.collected_date, c.type, c.title, c.amount, (c.funds as any)?.name, c.donor_name, c.donor_phone, c.reference_no, c.notes])
  )

  const billsCsv = csv(
    ['utility_type','provider','account_no','billing_period','amount','due_date','paid','paid_date','fund','notes'],
    (bills ?? []).map(b => [b.utility_type, b.provider, b.account_no, b.billing_period, b.amount, b.due_date, b.paid, b.paid_date, (b.funds as any)?.name, b.notes])
  )

  const inKindCsv = csv(
    ['received_date','category','item_name','quantity','unit','estimated_value','donor_name','condition','status','notes'],
    (inKind ?? []).map(i => [i.received_date, i.category, i.item_name, i.quantity, i.unit, i.estimated_value, i.donor_name, i.condition, i.status, i.notes])
  )

  const boardCsv = csv(
    ['full_name','position','phone','email','term_start','term_end','status'],
    (board ?? []).map(b => [b.full_name, b.position, b.phone, b.email, b.term_start, b.term_end, b.status])
  )

  const readme = `MasjidHub LK — Full Data Backup\r\nMasjid: ${masjidName}\r\nExport Date: ${exportDate}\r\n`

  const zip = buildZip([
    { name: 'README.txt',           content: readme            },
    { name: 'members.csv',          content: membersCsv        },
    { name: 'monthly_fees.csv',     content: feesCsv           },
    { name: 'payments.csv',         content: paymentsCsv       },
    { name: 'funds.csv',            content: fundsCsv          },
    { name: 'expenses.csv',         content: expensesCsv       },
    { name: 'collections.csv',      content: collectionsCsv    },
    { name: 'bills.csv',            content: billsCsv          },
    { name: 'in_kind_donations.csv',content: inKindCsv         },
    { name: 'board_members.csv',    content: boardCsv          },
    { name: 'areas.csv',            content: areasCsv          },
    { name: 'announcements.csv',    content: announcementsCsv  },
    { name: 'salaries.csv',         content: salariesCsv       },
  ])

  const safeSlug = masjidName.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'masjid'
  const filename = `masjidhub-export-${safeSlug}-${exportDate}.zip`

  return new NextResponse(Buffer.from(zip), {
    headers: {
      'Content-Type':        'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length':      String(zip.length),
    },
  })
}
