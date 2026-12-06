'use client'

import { useState } from 'react'

const INCLUDED_FILES = [
  { file: 'members.csv',        label: 'Members',        desc: 'All member records, welfare categories, location' },
  { file: 'monthly_fees.csv',   label: 'Monthly Fees',   desc: 'Complete fee history — every month per member' },
  { file: 'payments.csv',       label: 'Payments',       desc: 'All payment transactions with fund allocation' },
  { file: 'funds.csv',          label: 'Funds',          desc: 'Fund accounts and current balances' },
  { file: 'expenses.csv',       label: 'Expenses',       desc: 'All expense records' },
  { file: 'areas.csv',          label: 'Areas',          desc: 'Masjid zones and areas' },
  { file: 'announcements.csv',  label: 'Announcements',  desc: 'All announcements' },
  { file: 'salaries.csv',       label: 'Salaries',       desc: 'Salary payment records' },
  { file: 'README.txt',         label: 'README',         desc: 'Export metadata and field descriptions' },
]

interface Stats { members: number; fees: number; payments: number; expenses: number }

export function ExportClient({ stats }: { stats: Stats }) {
  const [downloading, setDownloading] = useState(false)
  const [done,        setDone]        = useState(false)
  const [error,       setError]       = useState<string | null>(null)

  async function handleExport() {
    setDownloading(true)
    setDone(false)
    setError(null)
    try {
      const resp = await fetch('/api/export')
      if (!resp.ok) {
        const err = await resp.json()
        throw new Error(err.error ?? 'Export failed')
      }
      const blob     = await resp.blob()
      const filename = resp.headers.get('Content-Disposition')
        ?.match(/filename="([^"]+)"/)?.[1] ?? 'masjidhub-export.zip'

      // Trigger browser download
      const url  = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href     = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      setDone(true)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <div>
      {/* Stats summary */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 28 }}>
        {[
          { label: 'Members',   value: stats.members   },
          { label: 'Fee Rows',  value: stats.fees      },
          { label: 'Payments',  value: stats.payments  },
          { label: 'Expenses',  value: stats.expenses  },
        ].map(s => (
          <div key={s.label} style={{ background: 'white', borderRadius: 10, padding: '14px 18px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
            <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{s.label}</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--color-deep-teal)', marginTop: 2 }}>{s.value.toLocaleString()}</div>
          </div>
        ))}
      </div>

      {/* File list */}
      <div style={{ background: 'white', borderRadius: 14, padding: 24, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', marginBottom: 24 }}>
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 16 }}>Included in ZIP</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
          {INCLUDED_FILES.map((f, i) => (
            <div key={f.file} style={{
              display: 'flex', alignItems: 'center', gap: 14, padding: '10px 0',
              borderTop: i > 0 ? '1px solid var(--color-neutral-light)' : undefined,
            }}>
              <span style={{ fontSize: 16 }}>{f.file.endsWith('.txt') ? '📄' : '📊'}</span>
              <div style={{ flex: 1 }}>
                <span style={{ fontWeight: 600, fontSize: 13 }}>{f.file}</span>
                <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginLeft: 10 }}>{f.desc}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Warning */}
      <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 10, padding: '12px 16px', marginBottom: 24, fontSize: 13, color: '#92400e' }}>
        ⚠ This export contains confidential member data including names, phone numbers, and welfare information.
        Store the downloaded file securely and limit access appropriately.
      </div>

      {/* Download button */}
      <button
        onClick={handleExport}
        disabled={downloading}
        style={{
          background: downloading ? '#9ca3af' : 'var(--color-deep-teal)',
          color: 'white', border: 'none', borderRadius: 12,
          padding: '16px 36px', fontSize: 16, fontWeight: 800,
          cursor: downloading ? 'not-allowed' : 'pointer',
          display: 'flex', alignItems: 'center', gap: 12,
          boxShadow: downloading ? 'none' : '0 4px 14px rgba(0,0,0,0.15)',
          transition: 'all 0.15s',
        }}
      >
        {downloading ? (
          <>
            <span style={{ display: 'inline-block', width: 18, height: 18, border: '2px solid rgba(255,255,255,0.4)', borderTopColor: 'white', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
            Building ZIP…
          </>
        ) : (
          <>⬇ Download Full Backup (.zip)</>
        )}
      </button>

      {done && (
        <div style={{ marginTop: 14, background: '#dcfce7', color: '#15803d', borderRadius: 8, padding: '10px 16px', fontSize: 14, fontWeight: 600 }}>
          ✓ Export downloaded successfully.
        </div>
      )}

      {error && (
        <div style={{ marginTop: 14, background: '#fee2e2', color: '#dc2626', borderRadius: 8, padding: '10px 16px', fontSize: 14 }}>
          {error}
        </div>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      {/* Format notes */}
      <div style={{ marginTop: 32, padding: '20px 24px', background: 'white', borderRadius: 12, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', fontSize: 13, color: 'var(--color-text-secondary)' }}>
        <div style={{ fontWeight: 700, color: 'var(--color-text-primary)', marginBottom: 10 }}>Format notes</div>
        <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
          <li>All files are UTF-8 encoded CSV, compatible with Excel, Google Sheets, and LibreOffice</li>
          <li>Open Excel → Data → From Text/CSV → select UTF-8 encoding if characters appear broken</li>
          <li>Welfare categories are semicolon-separated in a single column (e.g. <code>sister_under_care;special_needs</code>)</li>
          <li>All amounts are in Sri Lankan Rupees (LKR)</li>
          <li>Dates are ISO 8601 format: <code>YYYY-MM-DD</code></li>
        </ul>
      </div>
    </div>
  )
}
