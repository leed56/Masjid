import { createClient } from '@/lib/supabase/server'
import { ExportClient } from './ExportClient'

export default async function ExportPage() {
  const supabase = await createClient()

  const [
    { count: members },
    { count: fees },
    { count: payments },
    { count: expenses },
  ] = await Promise.all([
    supabase.from('members').select('*', { count: 'exact', head: true }),
    supabase.from('member_monthly_fees').select('*', { count: 'exact', head: true }),
    supabase.from('payments').select('*', { count: 'exact', head: true }),
    supabase.from('expenses').select('*', { count: 'exact', head: true }),
  ])

  const stats = { members: members ?? 0, fees: fees ?? 0, payments: payments ?? 0, expenses: expenses ?? 0 }

  return (
    <div style={{ maxWidth: 680 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Data Export</h1>
      <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 28 }}>
        Download a complete backup of your masjid data as a ZIP archive of CSV files.
        Use for audits, migration, or offline analysis.
      </p>
      <ExportClient stats={stats} />
    </div>
  )
}
