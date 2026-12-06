'use client'

import { useState, useTransition, useRef } from 'react'
import { previewImport, confirmImport, ParsedRow, ImportResult } from './actions'

const PREVIEW_COLS = ['full_name', 'member_code', 'area_name', 'house_no', 'phone', 'monthly_fee_amount', 'status', 'welfare_categories']

export function ImportClient() {
  const [rows,     setRows]     = useState<ParsedRow[] | null>(null)
  const [result,   setResult]   = useState<ImportResult | null>(null)
  const [pending,  startTransition] = useTransition()
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const validRows   = (rows ?? []).filter(r => r.valid)
  const invalidRows = (rows ?? []).filter(r => !r.valid)

  function handleFile(file: File) {
    const fd = new FormData()
    fd.append('csv', file)
    startTransition(async () => {
      const parsed = await previewImport(fd)
      setRows(parsed)
      setResult(null)
    })
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault(); setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  function handleConfirm() {
    if (!rows) return
    startTransition(async () => {
      const res = await confirmImport(rows)
      setResult(res)
      setRows(null)
    })
  }

  // ── Success screen ──
  if (result) {
    return (
      <div style={{ background: 'white', borderRadius: 12, padding: 32, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', textAlign: 'center' }}>
        <div style={{ fontSize: 48, marginBottom: 12 }}>{result.errors.length === 0 ? '✅' : '⚠️'}</div>
        <div style={{ fontSize: 22, fontWeight: 800, marginBottom: 8 }}>Import Complete</div>
        <div style={{ display: 'flex', gap: 20, justifyContent: 'center', marginBottom: 20 }}>
          <Chip label="Imported"   value={result.imported} color="#16a34a" />
          <Chip label="Skipped"    value={result.skipped}  color="#d97706" />
        </div>
        {result.errors.length > 0 && (
          <div style={{ background: '#fef2f2', borderRadius: 10, padding: 16, marginBottom: 20, textAlign: 'left' }}>
            <div style={{ fontWeight: 700, color: '#dc2626', marginBottom: 8 }}>Rows that failed to insert:</div>
            {result.errors.map((e, i) => (
              <div key={i} style={{ fontSize: 13, color: '#dc2626', marginBottom: 4 }}>Row {e.row}: {e.error}</div>
            ))}
          </div>
        )}
        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
          <a href="/members" style={primaryBtn}>View Members →</a>
          <button onClick={() => { setResult(null); setRows(null) }} style={secondaryBtn}>Import Another File</button>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Step 2 — Upload */}
      <div style={{ background: 'white', borderRadius: 12, padding: 20, marginBottom: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14 }}>Step 2 — Upload your filled CSV</div>

        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          onClick={() => fileRef.current?.click()}
          style={{
            border: `2px dashed ${dragOver ? 'var(--color-primary-green)' : 'var(--color-neutral-light)'}`,
            borderRadius: 12, padding: '36px 20px', textAlign: 'center', cursor: 'pointer',
            background: dragOver ? '#f0fdf4' : '#fafafa', transition: 'all 0.15s',
          }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>📂</div>
          <div style={{ fontWeight: 600, fontSize: 15 }}>Drop your CSV here or click to browse</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>Only .csv files</div>
          <input ref={fileRef} type="file" accept=".csv,text/csv" style={{ display: 'none' }}
            onChange={e => { const f = e.target.files?.[0]; if (f) handleFile(f) }} />
        </div>

        {pending && !rows && (
          <div style={{ textAlign: 'center', padding: 16, color: 'var(--color-text-secondary)', fontSize: 14 }}>
            Parsing CSV…
          </div>
        )}
      </div>

      {/* Step 3 — Preview */}
      {rows && rows.length > 0 && (
        <div style={{ background: 'white', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--color-neutral-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontWeight: 700, fontSize: 15 }}>Step 3 — Review &amp; Confirm</span>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                {rows.length} rows parsed ·{' '}
                <span style={{ color: '#16a34a', fontWeight: 700 }}>{validRows.length} ready</span>
                {invalidRows.length > 0 && <> · <span style={{ color: '#dc2626', fontWeight: 700 }}>{invalidRows.length} with errors</span></>}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setRows(null)} style={secondaryBtn}>← Re-upload</button>
              {validRows.length > 0 && (
                <button onClick={handleConfirm} disabled={pending} style={primaryBtn}>
                  {pending ? 'Importing…' : `Import ${validRows.length} Members`}
                </button>
              )}
            </div>
          </div>

          {/* Error summary */}
          {invalidRows.length > 0 && (
            <div style={{ background: '#fef2f2', borderLeft: '4px solid #dc2626', padding: '12px 20px', margin: 16, borderRadius: 8 }}>
              <div style={{ fontWeight: 700, color: '#dc2626', marginBottom: 8 }}>
                {invalidRows.length} row{invalidRows.length !== 1 ? 's' : ''} have errors and will be skipped:
              </div>
              {invalidRows.map(r => (
                <div key={r.row} style={{ fontSize: 13, color: '#dc2626', marginBottom: 3 }}>
                  <strong>Row {r.row}:</strong> {r.errors.join(' · ')}
                </div>
              ))}
            </div>
          )}

          {/* Preview table */}
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: 'var(--color-light-cream)' }}>
                  <th style={th}>Row</th>
                  {PREVIEW_COLS.map(c => <th key={c} style={th}>{c.replace(/_/g, ' ')}</th>)}
                  <th style={th}>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.row} style={{ borderTop: '1px solid var(--color-neutral-light)', background: r.valid ? undefined : '#fff5f5' }}>
                    <td style={{ ...td, color: 'var(--color-text-secondary)', fontSize: 11 }}>{r.row}</td>
                    {PREVIEW_COLS.map(col => (
                      <td key={col} style={{ ...td, maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {r.data[col] || <span style={{ color: '#d1d5db' }}>—</span>}
                      </td>
                    ))}
                    <td style={td}>
                      {r.valid
                        ? <span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>✓ Ready</span>
                        : <span style={{ background: '#fee2e2', color: '#dc2626', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }} title={r.errors.join('\n')}>✗ {r.errors.length} error{r.errors.length !== 1 ? 's' : ''}</span>
                      }
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {rows && rows.length === 0 && (
        <div style={{ background: '#fef3c7', borderRadius: 12, padding: 20, textAlign: 'center', color: '#92400e', fontSize: 14 }}>
          No data rows found. Make sure you removed the comment lines (starting with #) and have at least one data row.
        </div>
      )}
    </>
  )
}

function Chip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 32, fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{label}</div>
    </div>
  )
}

const primaryBtn  = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 700, cursor: 'pointer', textDecoration: 'none', display: 'inline-block' } as const
const secondaryBtn = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '10px 16px', fontSize: 13, fontWeight: 600, cursor: 'pointer' } as const
const th = { padding: '9px 14px', textAlign: 'left' as const, fontSize: 11, fontWeight: 700, color: 'var(--color-text-secondary)', whiteSpace: 'nowrap' as const }
const td = { padding: '9px 14px' }
