import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { redirect, notFound } from 'next/navigation'
import Link from 'next/link'
import { updateMasjid, resetMasjidAdminPassword, recordPayment, resetDemoMasjid } from '../actions'
import { computeBilling } from '@/lib/billing'

const TYPES = [
  { value: 'jumma',            label: 'Jumma Masjid' },
  { value: 'masjid',           label: 'Masjid' },
  { value: 'thakkiya',         label: 'Thakkiya' },
  { value: 'madrasa_attached', label: 'Madrasa (Attached)' },
  { value: 'other',            label: 'Other' },
]

export default async function EditMasjidPage({
  params, searchParams,
}: { params: { id: string }; searchParams: { error?: string; ok?: string } }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const admin = createAdminClient()
  const { data: isSuperAdmin } = await admin.from('super_admins').select('id').eq('id', user.id).single()
  if (!isSuperAdmin) redirect('/dashboard')

  const { data: masjid } = await admin.from('masjids').select('*').eq('id', params.id).maybeSingle()
  if (!masjid) notFound()

  const { data: sub } = await admin.from('subscriptions').select('*').eq('masjid_id', params.id).maybeSingle()
  const { data: link } = await admin.from('masjid_users').select('user_id').eq('masjid_id', params.id).eq('role', 'masjid_admin').maybeSingle()
  let adminEmail = '—'
  if (link) {
    const { data: u } = await admin.auth.admin.getUserById(link.user_id)
    adminEmail = u.user?.email ?? '—'
  }

  const expiresVal = sub?.expires_at ? new Date(sub.expires_at).toISOString().split('T')[0] : ''

  const billing = computeBilling(sub as any, Date.now())
  const expFmt = sub?.expires_at ? new Date(sub.expires_at).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'
  const trialPending = (sub as any)?.trial_pending === true
  const billLabel =
    !sub            ? 'No subscription' :
    trialPending    ? 'Trial — starts on masjid’s first login' :
    billing.state === 'trial'   ? `Free Pro trial — ${billing.daysLeft} day(s) left (until ${expFmt})` :
    billing.state === 'expired' ? `Expired on ${expFmt} — reminder showing to masjid` :
                                  `Paid — active until ${expFmt}${billing.daysLeft != null ? ` (${billing.daysLeft} day(s) left)` : ''}`
  const billColor =
    !sub || billing.state === 'expired' ? { bg: '#fef2f2', bd: '#fca5a5', fg: '#991b1b' } :
    billing.state === 'trial'           ? { bg: '#fffbeb', bd: '#fde68a', fg: '#92400e' } :
                                          { bg: '#dcfce7', bd: '#86efac', fg: '#166534' }

  return (
    <div className="sa-page" style={{ minHeight: '100vh', background: '#f5f5f0', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 600 }}>
        <Link href="/super-admin" style={{ color: '#6b7280', fontSize: 13 }}>← All Masjids</Link>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1.2, textTransform: 'uppercase', color: '#1a7a4a', marginTop: 10 }}>Edit Masjid</div>
        <h1 style={{ fontSize: 24, fontWeight: 800, margin: '4px 0 6px', color: '#111', letterSpacing: '-0.5px' }}>{masjid.name}</h1>
        <p style={{ color: '#6b7280', fontSize: 13, marginBottom: 24 }}>Admin login: <strong>{adminEmail}</strong></p>

        {searchParams.error && <Banner color="#fee2e2" border="#fca5a5" text="#991b1b">⚠ {searchParams.error}</Banner>}
        {searchParams.ok && <Banner color="#dcfce7" border="#86efac" text="#166534">✓ {searchParams.ok}</Banner>}

        {/* Billing status + one-click renewal */}
        <div style={{ marginBottom: 20 }}>
          <Section title="Billing & Payment">
            <div style={{ background: billColor.bg, border: `1px solid ${billColor.bd}`, color: billColor.fg, borderRadius: 8, padding: '10px 12px', fontSize: 13, fontWeight: 700 }}>
              {billLabel}
            </div>
            <p style={{ fontSize: 12, color: '#6b7280', margin: '2px 0 0' }}>
              Record an upfront payment — extends from the later of today or the current expiry, and clears the masjid’s payment reminder.
            </p>
            <form action={recordPayment.bind(null, masjid.id)} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <Field label="Months paid">
                  <select name="months" defaultValue="1" style={inp}>
                    <option value="1">1 month</option>
                    <option value="3">3 months</option>
                    <option value="6">6 months</option>
                    <option value="12">12 months</option>
                  </select>
                </Field>
              </div>
              <button type="submit" style={{ ...submitBtn, whiteSpace: 'nowrap' }}>Record Payment</button>
            </form>
          </Section>
        </div>

        {/* Masjid + subscription */}
        <form action={updateMasjid.bind(null, masjid.id)} style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <Section title="Masjid Details">
            <Field label="Name *"><input name="name" required defaultValue={masjid.name ?? ''} style={inp} /></Field>
            <div style={grid2}>
              <Field label="Type *">
                <select name="type" required defaultValue={masjid.type} style={inp}>
                  {TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
              </Field>
              <Field label="Status *">
                <select name="status" required defaultValue={masjid.status} style={inp}>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                  <option value="inactive">Inactive</option>
                </select>
              </Field>
            </div>
            <div style={grid2}>
              <Field label="District"><input name="district" defaultValue={masjid.district ?? ''} style={inp} /></Field>
              <Field label="City"><input name="city" defaultValue={masjid.city ?? ''} style={inp} /></Field>
            </div>
            <Field label="Address"><input name="address" defaultValue={masjid.address ?? ''} style={inp} /></Field>
            <div style={grid2}>
              <Field label="Phone"><input name="phone" defaultValue={masjid.phone ?? ''} style={inp} /></Field>
              <Field label="Contact Email"><input name="email" type="email" defaultValue={masjid.email ?? ''} style={inp} /></Field>
            </div>
          </Section>

          <Section title="Subscription">
            <div style={grid2}>
              <Field label="Plan">
                <input type="hidden" name="plan" value="pro" />
                <div style={{ ...inp, background: '#f9fafb', color: '#166534', fontWeight: 700 }}>Pro</div>
              </Field>
              <Field label="Status">
                <select name="sub_status" defaultValue={sub?.status ?? 'active'} style={inp}>
                  <option value="active">Active</option>
                  <option value="expired">Expired</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </Field>
            </div>
            <Field label="Expires"><input name="expires_at" type="date" defaultValue={expiresVal} style={inp} /></Field>
          </Section>

          <div style={{ display: 'flex', gap: 12 }}>
            <button type="submit" style={submitBtn}>Save Changes</button>
            <Link href="/super-admin" style={cancelBtn}>Cancel</Link>
          </div>
        </form>

        {/* Demo controls — only for the public demo masjid */}
        {masjid.id === 'aaaaaaaa-0000-0000-0000-000000000001' && (
          <div style={{ marginTop: 24 }}>
            <Section title="Demo Controls">
              <p style={{ fontSize: 12, color: '#6b7280', margin: 0 }}>
                This is the public demo masjid (shared via the <strong>/demo</strong> link). Visitors can edit its data.
                Reset wipes all demo records and re-loads the clean, fully-populated sample (28 members, payments, collections, staff, board, etc.).
              </p>
              <form action={resetDemoMasjid.bind(null, masjid.id)}>
                <button type="submit" style={{ ...submitBtn, background: '#b45309' }}>↻ Reset Demo Data</button>
              </form>
            </Section>
          </div>
        )}

        {/* Reset password — separate form */}
        <div style={{ marginTop: 24 }}>
          <Section title="Reset Admin Password">
            <p style={{ fontSize: 12, color: '#6b7280', marginBottom: 4 }}>Sets a new login password for <strong>{adminEmail}</strong>. Share it securely.</p>
            <form action={resetMasjidAdminPassword.bind(null, masjid.id)} style={{ display: 'flex', gap: 10, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <Field label="New Password"><input name="new_password" minLength={6} required style={inp} placeholder="min 6 characters" /></Field>
              </div>
              <button type="submit" style={{ ...submitBtn, background: '#0f5e6b', whiteSpace: 'nowrap' }}>Reset</button>
            </form>
          </Section>
        </div>
      </div>
    </div>
  )
}

function Banner({ color, border, text, children }: { color: string; border: string; text: string; children: React.ReactNode }) {
  return <div style={{ background: color, border: `1px solid ${border}`, color: text, borderRadius: 8, padding: '12px 14px', fontSize: 13, fontWeight: 600, marginBottom: 16 }}>{children}</div>
}
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontWeight: 700, fontSize: 14, color: '#0f5e6b', marginBottom: 16 }}>{title}</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>{children}</div>
    </div>
  )
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontSize: 12, fontWeight: 600, color: '#6b7280' }}>{label}</label>
      {children}
    </div>
  )
}
const grid2: React.CSSProperties = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }
const inp: React.CSSProperties = { border: '1px solid #e5e7eb', borderRadius: 8, padding: '10px 12px', fontSize: 14, width: '100%', background: 'white' }
const submitBtn: React.CSSProperties = { background: '#1a7a4a', color: 'white', border: 'none', borderRadius: 8, padding: '12px 28px', fontSize: 15, fontWeight: 700, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: '#6b7280', border: '1px solid #e5e7eb', borderRadius: 8, padding: '12px 24px', fontSize: 15, textDecoration: 'none', display: 'inline-block' }
