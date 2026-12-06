import { NextResponse } from 'next/server'

const HEADERS = [
  'member_code',
  'full_name',
  'gender',
  'nic',
  'occupation',
  'area_name',
  'house_no',
  'building_name',
  'floor_no',
  'landmark',
  'address',
  'district',
  'phone',
  'whatsapp',
  'email',
  'family_members_count',
  'monthly_fee_amount',
  'fee_category',
  'registered_date',
  'status',
  'welfare_categories',
  'notes',
]

const EXAMPLE = [
  'M-0001',
  'Ahmed Mohamed',
  'male',
  '198012345678',
  'Teacher',
  'Station Road',
  '12',
  '',
  '',
  'Near the blue gate',
  '12 Station Road, Pettah',
  'Colombo',
  '+94771234567',
  '+94771234567',
  'ahmed@example.com',
  '4',
  '500',
  'standard',
  '2024-01-01',
  'active',
  '',
  '',
]

const NOTES = [
  '# MasjidHub LK — Member Import Template',
  '# Instructions:',
  '#   - Do not change column headers in row 2',
  '#   - area_name must exactly match an area you have defined in Settings > Areas',
  '#   - gender: male / female',
  '#   - fee_category: standard / reduced / exempted / sponsored',
  '#   - status: active / inactive / moved / deceased / exempted',
  '#   - registered_date: YYYY-MM-DD format',
  '#   - welfare_categories: comma-separated from: sister_under_care, yateem_fatherless, yateem_orphan, special_needs',
  '#   - monthly_fee_amount: number in LKR (e.g. 500)',
  '#   - Delete this comment block (rows starting with #) before uploading',
  '',
]

export async function GET() {
  const rows = [
    ...NOTES,
    HEADERS.join(','),
    EXAMPLE.map(v => v.includes(',') ? `"${v}"` : v).join(','),
  ]

  return new NextResponse(rows.join('\r\n'), {
    headers: {
      'Content-Type':        'text/csv',
      'Content-Disposition': 'attachment; filename="masjidhub-members-template.csv"',
    },
  })
}
