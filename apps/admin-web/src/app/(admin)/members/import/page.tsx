import { ImportClient } from './ImportClient'
import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import Link from 'next/link'

export default async function ImportPage() {
  const supabase     = await createClient()
  const masjidId     = await getActiveMasjidId()
  const { data: areas } = await supabase
    .from('masjid_areas').select('name').eq('masjid_id', masjidId).order('sort_order')

  return (
    <div style={{ maxWidth: 1160 }}>
      <div style={{ marginBottom: 24 }}>
        <Link href="/members" style={{ color: 'var(--color-text-secondary)', fontSize: 13, textDecoration: 'none' }}>← Members</Link>
        <h1 style={{ fontSize: 22, fontWeight: 800, marginTop: 6, marginBottom: 4 }}>Import Members from CSV</h1>
        <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', margin: 0 }}>
          Bulk-add members from a spreadsheet. Download the template, fill it in, then upload.
        </p>
      </div>

      {/* Step 1 — Download template */}
      <div style={{ background: 'white', borderRadius: 12, padding: 20, marginBottom: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 12 }}>Step 1 — Download the template</div>
        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start' }}>
          <a href="/members/import/template"
            style={{ background: 'var(--color-deep-teal)', color: 'white', padding: '10px 20px', borderRadius: 8, textDecoration: 'none', fontSize: 14, fontWeight: 700, display: 'inline-block' }}>
            ↓ Download CSV Template
          </a>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.7 }}>
            Open in Excel or Google Sheets. Fill one member per row.<br />
            <strong>Your defined areas:</strong>{' '}
            {(areas ?? []).length > 0
              ? (areas ?? []).map(a => a.name).join(', ')
              : <span style={{ color: '#d97706' }}>No areas set up yet — <a href="/settings/areas" style={{ color: '#d97706' }}>add areas first</a></span>
            }<br />
            Use the exact area name in the <code style={{ background: '#f3f4f6', padding: '1px 5px', borderRadius: 4 }}>area_name</code> column.
          </div>
        </div>
      </div>

      {/* Steps 2 & 3 — Upload + preview + confirm */}
      <ImportClient />
    </div>
  )
}
