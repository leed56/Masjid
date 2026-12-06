'use client'

import { useState, useTransition, useEffect } from 'react'
import { lookupMember, MemberPortalData } from './actions'

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

const STATUS_STYLE: Record<string, { bg: string; text: string; label: string }> = {
  paid:           { bg: '#dcfce7', text: '#15803d', label: 'Paid' },
  unpaid:         { bg: '#fee2e2', text: '#dc2626', label: 'Unpaid' },
  overdue:        { bg: '#fef3c7', text: '#d97706', label: 'Overdue' },
  partially_paid: { bg: '#e0f2fe', text: '#0369a1', label: 'Partial' },
  exempted:       { bg: '#f3f4f6', text: '#6b7280', label: 'Exempted' },
}

export function PortalClient({ prefillCode = '' }: { prefillCode?: string }) {
  const [code,      setCode]      = useState(prefillCode)
  const [data,      setData]      = useState<MemberPortalData | null>(null)
  const [error,     setError]     = useState<string | null>(null)
  const [pending,   startLookup]  = useTransition()

  // Auto-lookup when arriving via shared link with ?code=
  useEffect(() => {
    if (prefillCode.trim()) handleLookup()
  }, [])  // eslint-disable-line react-hooks/exhaustive-deps

  function handleLookup() {
    setError(null)
    setData(null)
    startLookup(async () => {
      const result = await lookupMember(code)
      if ('error' in result) { setError(result.error); return }
      setData(result)
    })
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter') handleLookup()
  }

  return (
    <div style={{ minHeight: '100vh', background: '#f7f6f1', fontFamily: 'var(--font-geist-sans, system-ui)' }}>
      {/* Hero */}
      <div style={{ position: 'relative', overflow: 'hidden', background: 'linear-gradient(125deg,#0F5E6B,#1A7A4A)', padding: '20px 24px 26px' }}>
        <div style={{ position: 'absolute', right: -60, top: -60, width: 200, height: 200, background: 'radial-gradient(circle,rgba(255,255,255,0.12),transparent 70%)', borderRadius: '50%' }} />
        <div style={{ position: 'relative', maxWidth: 680, margin: '0 auto' }}>
          <div style={{ fontSize: 18, fontWeight: 800, color: 'white' }}>MasjidHub LK</div>
          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>Member Self-Service Portal</div>
        </div>
      </div>

      <div style={{ maxWidth: 680, margin: '0 auto', padding: '24px 16px 40px' }}>

        {/* Lookup card */}
        <div style={{ background: 'white', borderRadius: 18, padding: 28, boxShadow: '0 4px 20px rgba(17,24,39,0.06)', border: '1px solid rgba(17,24,39,0.05)', marginBottom: 22, marginTop: -42, position: 'relative' }}>
          <h1 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 6px', letterSpacing: '-0.4px' }}>Check your account</h1>
          <p style={{ fontSize: 14, color: '#6b7280', margin: '0 0 22px' }}>
            Enter your member code to view your fee history and outstanding balance.
          </p>
          <div className="portal-lookup">
            <input
              type="text"
              value={code}
              onChange={e => setCode(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="e.g. MEM-0042"
              style={{
                border: '2px solid #e5e7eb',
                borderRadius: 10,
                padding: '13px 16px',
                fontSize: 16,
                fontFamily: 'monospace',
                outline: 'none',
                letterSpacing: 1,
              }}
              autoFocus
            />
            <button
              onClick={handleLookup}
              disabled={pending || !code.trim()}
              style={{
                background: '#1a7a4a',
                color: 'white',
                border: 'none',
                borderRadius: 10,
                padding: '13px 24px',
                fontSize: 15,
                fontWeight: 700,
                cursor: 'pointer',
                opacity: (pending || !code.trim()) ? 0.6 : 1,
                whiteSpace: 'nowrap',
              }}
            >
              {pending ? 'Looking up…' : 'Look Up →'}
            </button>
          </div>
          {error && (
            <div style={{ marginTop: 14, background: '#fee2e2', color: '#dc2626', borderRadius: 8, padding: '10px 14px', fontSize: 14, fontWeight: 500 }}>
              {error}
            </div>
          )}
        </div>

        {/* Results */}
        {data && <PortalResult data={data} />}

        {/* Footer */}
        <p style={{ textAlign: 'center', fontSize: 12, color: '#9ca3af', marginTop: 32 }}>
          This portal is read-only. Contact your masjid admin for any changes.
        </p>
      </div>
    </div>
  )
}

function PortalResult({ data }: { data: MemberPortalData }) {
  const { member, masjid, fees, summary } = data
  const unpaidFees = fees.filter(f => ['unpaid', 'overdue', 'partially_paid'].includes(f.status))

  const memberStatusStyle: Record<string, { bg: string; text: string }> = {
    active:   { bg: '#dcfce7', text: '#15803d' },
    inactive: { bg: '#f3f4f6', text: '#6b7280' },
    exempted: { bg: '#e0f2fe', text: '#0369a1' },
    deceased: { bg: '#fee2e2', text: '#dc2626' },
    moved:    { bg: '#fef3c7', text: '#92400e' },
  }
  const mst = memberStatusStyle[member.status] ?? { bg: '#f3f4f6', text: '#6b7280' }

  return (
    <div>
      {/* Member header card */}
      <div style={{ background: 'white', borderRadius: 18, overflow: 'hidden', boxShadow: '0 4px 20px rgba(17,24,39,0.06)', border: '1px solid rgba(17,24,39,0.05)', marginBottom: 16 }}>
        <div style={{ background: 'linear-gradient(125deg,#0F5E6B,#1A7A4A)', padding: '20px 24px', display: 'flex', alignItems: 'center', gap: 16 }}>
          {masjid.logo_url && (
            <img src={masjid.logo_url} alt="Logo"
              style={{ width: 48, height: 48, borderRadius: 8, objectFit: 'contain', background: 'white', padding: 4 }} />
          )}
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'white' }}>{masjid.name}</div>
            {masjid.address && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.7)', marginTop: 2 }}>{masjid.address}</div>}
          </div>
        </div>
        <div className="portal-headrow" style={{ padding: '20px 24px' }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800, color: '#111' }}>{member.full_name}</div>
            <div style={{ fontSize: 13, color: '#6b7280', marginTop: 3, fontFamily: 'monospace', letterSpacing: 0.5 }}>{member.member_code}</div>
            {member.area_name && <div style={{ fontSize: 13, color: '#6b7280', marginTop: 2 }}>📍 {member.area_name}</div>}
            {member.phone && (
              <a href={`tel:${member.phone}`} style={{ fontSize: 13, color: '#1e6b8a', marginTop: 2, display: 'block', textDecoration: 'none' }}>
                📞 {member.phone}
              </a>
            )}
          </div>
          <div className="portal-headright" style={{ textAlign: 'right' }}>
            <span style={{ background: mst.bg, color: mst.text, fontSize: 12, fontWeight: 700, padding: '4px 12px', borderRadius: 999 }}>
              {member.status.charAt(0).toUpperCase() + member.status.slice(1)}
            </span>
            <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 8 }}>
              LKR {member.monthly_fee_amount.toLocaleString()}/month
            </div>
          </div>
        </div>
      </div>

      {/* Summary cards */}
      <div className="portal-grid3" style={{ marginBottom: 16 }}>
        <SumCard label="Total Paid" value={`LKR ${summary.totalPaid.toLocaleString()}`} color="#15803d" />
        <SumCard
          label="Outstanding"
          value={summary.totalUnpaid > 0 ? `LKR ${summary.totalUnpaid.toLocaleString()}` : 'Clear ✓'}
          color={summary.totalUnpaid > 0 ? '#dc2626' : '#15803d'}
          alert={summary.totalUnpaid > 0}
        />
        <SumCard
          label="Overdue Months"
          value={String(summary.overdueMonths)}
          color={summary.overdueMonths > 0 ? '#d97706' : '#15803d'}
        />
      </div>

      {/* Unpaid alert */}
      {unpaidFees.length > 0 && (
        <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 12, padding: '14px 18px', marginBottom: 16 }}>
          <div style={{ fontWeight: 700, color: '#92400e', fontSize: 14, marginBottom: 4 }}>
            ⚠ {unpaidFees.length} month{unpaidFees.length > 1 ? 's' : ''} outstanding
          </div>
          <div style={{ fontSize: 13, color: '#92400e' }}>
            Please contact the masjid office or your area collector to settle your fees.
          </div>
          {masjid.phone && (
            <a href={`tel:${masjid.phone}`}
              style={{ display: 'inline-block', marginTop: 8, background: '#d97706', color: 'white', padding: '6px 14px', borderRadius: 8, fontSize: 13, fontWeight: 700, textDecoration: 'none' }}>
              Call Masjid Office
            </a>
          )}
        </div>
      )}

      {/* Fee history table */}
      <div style={{ background: 'white', borderRadius: 18, boxShadow: '0 4px 20px rgba(17,24,39,0.06)', border: '1px solid rgba(17,24,39,0.05)', overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid #f3f4f6', fontWeight: 800, fontSize: 15, letterSpacing: '-0.2px' }}>
          Fee History
        </div>
        {fees.length === 0 && (
          <div style={{ padding: 32, textAlign: 'center', color: '#9ca3af', fontSize: 14 }}>No fee records found.</div>
        )}
        {fees.map((fee, i) => {
          const st = STATUS_STYLE[fee.status] ?? STATUS_STYLE['unpaid']
          return (
            <div key={fee.id} style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '12px 20px',
              borderTop: i > 0 ? '1px solid #f9fafb' : undefined,
              background: fee.status === 'overdue' ? '#fffbeb' : undefined,
            }}>
              {/* Month */}
              <div style={{ width: 64, flexShrink: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111' }}>{MONTH_NAMES[fee.month - 1]}</div>
                <div style={{ fontSize: 11, color: '#9ca3af' }}>{fee.year}</div>
              </div>

              {/* Status badge */}
              <span style={{ background: st?.bg ?? '#f3f4f6', color: st?.text ?? '#374151', fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 999, flexShrink: 0 }}>
                {st?.label ?? fee.status}
              </span>

              {/* Amount */}
              <div style={{ flex: 1 }}>
                {fee.status === 'paid' ? (
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#15803d' }}>LKR {fee.amount_paid.toLocaleString()}</div>
                ) : (
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#dc2626' }}>LKR {fee.amount_due.toLocaleString()} due</div>
                )}
                {fee.paid_date && (
                  <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 1 }}>
                    Paid {new Date(fee.paid_date).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' })}
                  </div>
                )}
              </div>

              {/* Receipt link */}
              {fee.receipt_id && fee.receipt_number && (
                <a
                  href={`/payments/receipt/${fee.receipt_id}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    fontSize: 12, fontWeight: 700, color: '#1e6b8a',
                    background: '#e0f2fe', padding: '4px 12px', borderRadius: 8,
                    textDecoration: 'none', flexShrink: 0,
                  }}
                >
                  🧾 {fee.receipt_number}
                </a>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function SumCard({ label, value, color, alert }: { label: string; value: string; color: string; alert?: boolean }) {
  return (
    <div style={{
      background: 'white', borderRadius: 14, padding: '14px 16px',
      boxShadow: '0 2px 10px rgba(17,24,39,0.05)', border: '1px solid rgba(17,24,39,0.05)',
      borderLeft: `4px solid ${alert ? color : '#e8e8e3'}`,
    }}>
      <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 700, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800, color, letterSpacing: '-0.3px' }}>{value}</div>
    </div>
  )
}
