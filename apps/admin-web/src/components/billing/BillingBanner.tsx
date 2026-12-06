'use client'

import { useState } from 'react'
import type { BillingInfo } from '@/lib/billing'

function fmt(d: string | null) {
  if (!d) return ''
  return new Date(d).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' })
}

export function BillingBanner({ billing }: { billing: BillingInfo }) {
  const [hidden, setHidden] = useState(false)
  const { state, daysLeft, expiresAt } = billing

  // Nothing to show: active, healthy trial (>7 days left), or no subscription
  if (state === 'none' || state === 'active') return null
  if (state === 'trial' && (daysLeft == null || daysLeft > 7)) return null
  if (hidden && state !== 'expired') return null   // expired reminder is not dismissible

  const expired = state === 'expired'
  const bg     = expired ? '#fef2f2' : '#fffbeb'
  const border = expired ? '#fecaca' : '#fde68a'
  const fg     = expired ? '#991b1b' : '#92400e'

  const msg = expired
    ? `Your Pro plan expired${expiresAt ? ` on ${fmt(expiresAt)}` : ''}. Please renew to keep premium support — your data and full access are unaffected.`
    : `Your free Pro trial ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}${expiresAt ? ` (${fmt(expiresAt)})` : ''}. Contact MasjidHub LK to continue on a paid plan.`

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 10,
      background: bg, borderBottom: `1px solid ${border}`, color: fg,
      padding: '9px 16px', fontSize: 13, fontWeight: 600,
    }}>
      <span style={{ fontSize: 15 }}>{expired ? '⚠️' : '⏳'}</span>
      <span style={{ flex: 1 }}>{msg}</span>
      {!expired && (
        <button onClick={() => setHidden(true)} aria-label="Dismiss"
          style={{ background: 'none', border: 'none', color: fg, cursor: 'pointer', fontSize: 16, lineHeight: 1, opacity: 0.6 }}>×</button>
      )}
    </div>
  )
}
