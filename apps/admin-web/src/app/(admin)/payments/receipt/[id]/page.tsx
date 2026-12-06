import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import { formatLKR, formatDate } from '@masjidhub/utils'
import { PrintButton } from './PrintButton'
import { ShareReceiptButton } from './ShareReceiptButton'

export default async function ReceiptPage({ params }: { params: { id: string } }) {
  const supabase = await createClient()
  const { data: receipt } = await supabase.from('receipts').select('*, payments!receipts_payment_id_fkey(payment_date, method, notes, funds(name)), members(full_name, member_code, phone, address)').eq('id', params.id).single()
  if (!receipt) notFound()
  const { data: mjRow } = await supabase.from('masjids').select('name, address, phone, email, logo_url, registration_number').eq('id', receipt.masjid_id).maybeSingle()
  const masjid  = (mjRow as any) ?? {}
  const member  = receipt.members  as any
  const payment = receipt.payments as any
  const fund    = payment?.funds   as any
  const methodLabel: Record<string, string> = { cash: 'Cash', bank_transfer: 'Bank Transfer', cheque: 'Cheque', card: 'Card', online: 'Online' }

  const waText =
    `Assalamu Alaikum ${member?.full_name ?? ''},\n\n` +
    `Your payment to ${masjid.name ?? 'the masjid'} has been received. JazakAllah Khair.\n\n` +
    `🧾 Receipt: ${receipt.receipt_number}\n` +
    `💰 Amount: ${formatLKR(receipt.amount)}\n` +
    `📅 Date: ${formatDate(payment?.payment_date ?? receipt.created_at)}\n` +
    `💳 Method: ${methodLabel[payment?.method] ?? payment?.method ?? '—'}\n\n` +
    `— ${masjid.name ?? 'Masjid'}`

  return (
    <div>
      <div className="no-print" style={{ display: 'flex', gap: 12, marginBottom: 24, alignItems: 'center' }}>
        <a href="/payments" style={{ fontSize: 13, color: 'var(--color-text-secondary)', textDecoration: 'none' }}>Back to Payments</a>
        <div style={{ flex: 1 }} />
        {receipt.voided && <span style={{ background: '#fee2e2', color: '#dc2626', padding: '6px 14px', borderRadius: 8, fontSize: 13, fontWeight: 700 }}>VOIDED</span>}
        {!receipt.voided && <ShareReceiptButton phone={member?.phone} text={waText} receiptNumber={receipt.receipt_number} />}
        <PrintButton />
      </div>
      <div id="receipt-body" style={{ maxWidth: 680, margin: '0 auto', background: 'white', borderRadius: 14, boxShadow: '0 2px 16px rgba(0,0,0,0.08)', overflow: 'hidden', fontFamily: 'Georgia, serif', position: 'relative' }}>
        {receipt.voided && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 100, color: 'rgba(220,38,38,0.08)', fontWeight: 900, transform: 'rotate(-30deg)', pointerEvents: 'none', zIndex: 10, userSelect: 'none' }}>VOID</div>
        )}
        <div style={{ background: 'var(--color-deep-teal)', color: 'white', padding: '28px 36px', display: 'flex', alignItems: 'center', gap: 20 }}>
          {masjid.logo_url && <img src={masjid.logo_url} alt="Logo" crossOrigin="anonymous" style={{ width: 64, height: 64, objectFit: 'contain', borderRadius: 8, background: 'white', padding: 4 }} />}
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 22, fontWeight: 800 }}>{masjid.name ?? 'Masjid'}</div>
            {masjid.address && <div style={{ fontSize: 13, opacity: 0.8 }}>{masjid.address}</div>}
            <div style={{ fontSize: 12, opacity: 0.7 }}>{[masjid.phone, masjid.email].filter(Boolean).join(' - ')}</div>
            {masjid.registration_number && <div style={{ fontSize: 11, opacity: 0.6 }}>Reg. No: {masjid.registration_number}</div>}
          </div>
          <div style={{ textAlign: 'right', flexShrink: 0 }}>
            <div style={{ fontSize: 10, opacity: 0.7, letterSpacing: 1, textTransform: 'uppercase' }}>Official Receipt</div>
            <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'monospace', marginTop: 2 }}>{receipt.receipt_number}</div>
          </div>
        </div>
        <div style={{ background: '#f8f9fa', padding: '12px 36px', display: 'flex', gap: 40, fontSize: 13, borderBottom: '1px solid var(--color-neutral-light)', flexWrap: 'wrap' }}>
          <MetaItem label="Date Issued" value={formatDate(receipt.created_at)} />
          <MetaItem label="Payment Date" value={formatDate(payment?.payment_date)} />
          <MetaItem label="Method" value={methodLabel[payment?.method] ?? payment?.method ?? '---'} />
          {fund?.name && <MetaItem label="Fund" value={fund.name} />}
        </div>
        <div style={{ padding: '28px 36px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 28 }}>
            <div>
              <div style={{ fontSize: 10, color: 'var(--color-text-secondary)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 6 }}>Received From</div>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{member?.full_name ?? '---'}</div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Code: {member?.member_code ?? '---'}</div>
              {member?.phone && <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{member.phone}</div>}
              {member?.address && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{member.address}</div>}
            </div>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, color: 'var(--color-text-secondary)', fontWeight: 700, textTransform: 'uppercase', marginBottom: 6 }}>Amount Paid</div>
              <div style={{ fontSize: 38, fontWeight: 800, color: '#1a7a4a', lineHeight: 1 }}>{formatLKR(receipt.amount)}</div>
              <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 4 }}>Sri Lankan Rupees</div>
            </div>
          </div>
          {(payment?.notes || receipt.notes) && (
            <div style={{ background: '#f8f9fa', borderRadius: 8, padding: '10px 14px', marginBottom: 20, fontSize: 13, borderLeft: '3px solid #d1d5db' }}>
              <strong>Notes: </strong>{payment?.notes ?? receipt.notes}
            </div>
          )}
          {receipt.voided && receipt.void_reason && (
            <div style={{ background: '#fee2e2', borderRadius: 8, padding: '10px 14px', marginBottom: 20, fontSize: 13, color: '#dc2626', borderLeft: '3px solid #dc2626' }}>
              <strong>Void Reason: </strong>{receipt.void_reason}
            </div>
          )}
          <div style={{ borderTop: '2px dashed #e5e7eb', margin: '20px 0' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', fontSize: 11, color: 'var(--color-text-secondary)' }}>
            <div>
              <div>This receipt is computer-generated and valid without a physical signature.</div>
              <div>Issued by MasjidHub LK</div>
            </div>
            {!receipt.voided && (
              <div style={{
                width: 122, height: 122, borderRadius: '50%', border: '3px double #1a7a4a',
                display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                transform: 'rotate(-14deg)', color: '#1a7a4a', opacity: 0.92, flexShrink: 0,
              }}>
                <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 3, lineHeight: 1 }}>PAID</div>
                <div style={{ fontSize: 8.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, marginTop: 5, textAlign: 'center', maxWidth: 104, lineHeight: 1.2 }}>{masjid.name ?? 'Masjid'}</div>
                <div style={{ fontSize: 8, marginTop: 2 }}>{formatDate(payment?.payment_date ?? receipt.created_at)}</div>
              </div>
            )}
          </div>
        </div>
      </div>
      <style>{`@media print { .no-print { display: none !important; } body { background: white !important; } #receipt-body { box-shadow: none !important; border-radius: 0 !important; max-width: 100% !important; } }`}</style>
    </div>
  )
}

function MetaItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 10, color: 'var(--color-text-secondary)', fontWeight: 700, marginBottom: 2 }}>{label}</div>
      <div style={{ fontWeight: 600 }}>{value}</div>
    </div>
  )
}