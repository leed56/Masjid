import { createClient } from '@/lib/supabase/server'
import { getMyMasjids } from '@/lib/masjid-scope'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import Link from 'next/link'
import { formatDate, formatLKR } from '@masjidhub/utils'
import { approveExpense, softDeleteExpense } from './actions'

const CATEGORY_LABELS: Record<string, string> = {
  head_moulavi_salary:      'Head Moulavi Salary',
  muazzin_salary:           'Muazzin Salary',
  assistant_moulavi_salary: 'Asst. Moulavi Salary',
  madarsa_teacher_salary:   'Madarsa Teacher Salary',
  cleaner_salary:           'Cleaner Salary',
  security_salary:          'Security Salary',
  electricity:              'Electricity',
  water:                    'Water',
  internet:                 'Internet',
  sound_system:             'Sound System',
  carpet:                   'Carpet',
  ac_fan_repair:            'AC/Fan Repair',
  building_maintenance:     'Building Maintenance',
  wudu_toilet_maintenance:  'Wudu/Toilet Maintenance',
  ramadan_iftar:            'Ramadan Iftar',
  taraweeh_program:         'Taraweeh Program',
  jumma_guest_payment:      'Jumma Guest Payment',
  janaza_support:           'Janaza Support',
  printing_stationery:      'Printing/Stationery',
  bank_charges:             'Bank Charges',
  development_construction: 'Development/Construction',
  other:                    'Other',
}

export default async function ExpensesPage({
  searchParams,
}: { searchParams: { status?: string } }) {
  const supabase = await createClient()
  const [{ t, l }, mid] = await Promise.all([getServerT(), getActiveMasjidId()])
  const statusLabels: Record<string, string> = {
    All:      l('All', 'அனைத்தும்', 'සියල්ල'),
    pending:  l('Pending', 'நிலுவை', 'පොරොත්තු'),
    approved: l('Approved', 'அங்கீகரிக்கப்பட்டது', 'අනුමත'),
    paid:     l('Paid', 'செலுத்தப்பட்டது', 'ගෙවන ලදී'),
    rejected: l('Rejected', 'நிராகரிக்கப்பட்டது', 'ප්‍රතික්ෂේප'),
    draft:    l('Draft', 'வரைவு', 'කෙටුම්පත'),
  }

  let query = supabase
    .from('expenses')
    .select('*, funds(name)')
    .eq('masjid_id', mid)
    .is('deleted_at', null)
    .order('expense_date', { ascending: false })
    .limit(100)

  if (searchParams.status) query = query.eq('status', searchParams.status)

  const [{ data: expenses }, { data: funds }, { data: masjids }] = await Promise.all([
    query,
    supabase.from('funds').select('id, name, masjid_id').eq('masjid_id', mid).eq('status', 'active'),
    getMyMasjids('id, name'),
  ])

  const totalApproved = (expenses ?? [])
    .filter(e => e.status === 'approved' || e.status === 'paid')
    .reduce((s, e) => s + e.amount, 0)

  const pendingCount = (expenses ?? []).filter(e => e.status === 'pending').length

  return (
    <div>
      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('dash_eyebrow_outflow')}</div>
          <h1 className="prm-title">{t('nav_expenses')}</h1>
        </div>
        <Link href="/expenses/add" style={actionBtn}>+ {t('btn_add')} {t('nav_expenses')}</Link>
      </div>

      {/* Summary */}
      <div className="grid-3" style={{ marginBottom: 24 }}>
        <StatCard label={l('Total Approved (LKR)', 'மொத்த அங்கீகரிக்கப்பட்டவை (LKR)', 'මුළු අනුමත (LKR)')} value={formatLKR(totalApproved)} color="var(--color-danger)" />
        <StatCard label={l('Pending Approval', 'அங்கீகாரம் நிலுவை', 'අනුමැතිය පොරොත්තු')} value={pendingCount} color="var(--color-warning)" />
        <StatCard label={l('All Expenses', 'அனைத்து செலவுகள்', 'සියලුම වියදම්')} value={(expenses ?? []).length} color="var(--color-deep-teal)" />
      </div>

      {/* Filter */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {['All','pending','approved','paid','rejected','draft'].map(s => (
          <Link key={s} href={s === 'All' ? '/expenses' : `/expenses?status=${s}`} style={chip}>{statusLabels[s] ?? s}</Link>
        ))}
      </div>

      <div className="dash-card table-wrap" style={{ padding: 0 }}>
        <table className="prm-table" style={{ minWidth: 760 }}>
          <thead>
            <tr>
              {[
                l('Date', 'திகதி', 'දිනය'),
                l('Category', 'வகை', 'කාණ්ඩය'),
                l('Fund', 'நிதி', 'අරමුදල'),
                l('Amount', 'தொகை', 'මුදල'),
                l('Paid To', 'பெறுநர்', 'ගෙවූ අය'),
                t('mem_status'),
                l('Bill', 'பில்', 'බිල්පත'),
                l('Actions', 'செயல்கள்', 'ක්‍රියා'),
              ].map(h => (
                <th key={h} className="prm-th">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(expenses ?? []).map((e, i) => {
              const fund = e.funds as { name: string } | null
              return (
                <tr key={e.id} style={{ borderTop: i > 0 ? '1px solid var(--color-neutral-light)' : undefined }}>
                  <td style={td}>{formatDate(e.expense_date)}</td>
                  <td style={td}>{CATEGORY_LABELS[e.category] ?? e.category}</td>
                  <td style={td}>{fund?.name ?? '—'}</td>
                  <td style={{ ...td, fontWeight: 700, color: 'var(--color-danger)' }}>{formatLKR(e.amount)}</td>
                  <td style={{ ...td, color: 'var(--color-text-secondary)' }}>{e.paid_to ?? '—'}</td>
                  <td style={td}><StatusBadge status={e.status} label={statusLabels[e.status] ?? e.status} /></td>
                  <td style={td}>
                    {e.bill_url
                      ? <a href={e.bill_url} target="_blank" rel="noreferrer" style={{ color: 'var(--color-primary-green)', fontSize: 12 }}>{l('View ↗', 'பார் ↗', 'බලන්න ↗')}</a>
                      : <span style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>—</span>}
                  </td>
                  <td style={td}>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {e.status === 'pending' && (
                        <form action={approveExpense.bind(null, e.id)}>
                          <button type="submit" style={{ fontSize: 12, background: 'var(--color-success)', color: 'white', border: 'none', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontWeight: 600 }}>
                            {l('Approve', 'அங்கீகரி', 'අනුමත කරන්න')}
                          </button>
                        </form>
                      )}
                      <form action={softDeleteExpense.bind(null, e.id)}>
                        <button type="submit" style={{ fontSize: 12, background: 'var(--color-light-cream)', color: 'var(--color-danger)', border: '1px solid var(--color-danger)', borderRadius: 6, padding: '4px 10px', cursor: 'pointer', fontWeight: 600 }}>
                          {t('btn_delete')}
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              )
            })}
            {!expenses?.length && (
              <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-secondary)' }}>{l('No expenses found.', 'செலவுகள் எதுவும் இல்லை.', 'වියදම් කිසිවක් හමු නොවීය.')}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="dash-kpi" style={{ borderTop: `3px solid ${color}` }}>
      <div style={{ fontSize: 24, fontWeight: 800, color, letterSpacing: '-0.3px' }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 4 }}>{label}</div>
    </div>
  )
}

function StatusBadge({ status, label }: { status: string; label?: string }) {
  const map: Record<string, { bg: string; text: string }> = {
    approved: { bg: '#dcfce7', text: '#166534' },
    paid:     { bg: '#d1fae5', text: '#065f46' },
    pending:  { bg: '#fef3c7', text: '#92400e' },
    rejected: { bg: '#fee2e2', text: '#991b1b' },
    draft:    { bg: '#f3f4f6', text: '#6b7280' },
  }
  const c = map[status] ?? { bg: '#f3f4f6', text: '#374151' }
  return <span style={{ background: c.bg, color: c.text, padding: '2px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{label ?? status}</span>
}

const td: React.CSSProperties = { padding: '12px 16px' }
const actionBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', padding: '10px 20px', borderRadius: 8, textDecoration: 'none', fontSize: 14, fontWeight: 600 }
const chip: React.CSSProperties = { padding: '6px 14px', borderRadius: 8, fontSize: 13, fontWeight: 500, background: 'white', border: '1px solid var(--color-neutral-light)', textDecoration: 'none', color: 'var(--color-text-primary)' }
