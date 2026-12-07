import { createClient } from '@/lib/supabase/server'
import { saveReminderSettings, triggerManualReminder } from './actions'
import { formatDate } from '@masjidhub/utils'

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

export default async function ReminderSettingsPage() {
  const supabase = await createClient()

  const [{ data: masjidUser }, { data: logs }, { data: unpaidPreview }] = await Promise.all([
    supabase.from('masjid_users')
      .select('masjids(id, name, email, reminder_email_enabled, reminder_email_day, reminder_email_from_name)')
      .maybeSingle(),

    supabase.from('email_reminder_logs')
      .select('*, members(full_name, member_code)')
      .order('sent_at', { ascending: false })
      .limit(30),

    // Preview: who would receive next email (unpaid this month with email)
    supabase.from('member_monthly_fees')
      .select('id, amount_due, members!inner(id, full_name, member_code, email)')
      .eq('year', new Date().getFullYear())
      .eq('month', new Date().getMonth() + 1)
      .in('status', ['unpaid', 'overdue'])
      .not('members.email', 'is', null)
      .limit(50),
  ])

  const masjid = (masjidUser?.masjids as any) ?? {}
  const now    = new Date()

  const sentThisMonth = (logs ?? []).filter(l =>
    new Date(l.sent_at).getFullYear() === now.getFullYear() &&
    new Date(l.sent_at).getMonth() + 1 === now.getMonth() + 1
  ).length

  return (
    <div style={{ maxWidth: 1080 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>Email Reminders</h1>
      <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', marginBottom: 28 }}>
        Automated monthly fee reminders sent to unpaid members via email.
      </p>

      {/* Settings form */}
      <div style={{ background: 'white', borderRadius: 14, padding: 28, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', marginBottom: 24 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 20 }}>Reminder Settings</h2>
        <form action={saveReminderSettings}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18, marginBottom: 18 }}>
            <div>
              <label style={labelStyle}>Send Day of Month</label>
              <select name="reminder_email_day" defaultValue={masjid.reminder_email_day ?? 5}
                style={inputStyle}>
                {Array.from({ length: 28 }, (_, i) => i + 1).map(d => (
                  <option key={d} value={d}>{d}{ordinal(d)} of each month</option>
                ))}
              </select>
              <p style={hintStyle}>The edge function runs daily and fires emails on this day.</p>
            </div>
            <div>
              <label style={labelStyle}>From Name</label>
              <input name="reminder_email_from_name" type="text"
                defaultValue={masjid.reminder_email_from_name ?? masjid.name ?? ''}
                placeholder={masjid.name ?? 'Your Masjid Name'}
                style={inputStyle} />
              <p style={hintStyle}>Shown as the sender name in the email.</p>
            </div>
          </div>

          <div style={{ marginBottom: 20 }}>
            <label style={labelStyle}>Resend API Key</label>
            <input name="resend_api_key" type="password"
              placeholder="re_xxxxxxxxxxxx  (leave blank to keep current)"
              style={inputStyle} />
            <p style={hintStyle}>
              Get a free key at <a href="https://resend.com" target="_blank" rel="noreferrer" style={{ color: 'var(--color-primary-green)' }}>resend.com</a>.
              Free tier: 3,000 emails/month. Your key is stored encrypted in the database.
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 24, padding: '14px 18px', background: '#f8f9fa', borderRadius: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer' }}>
              <input name="reminder_email_enabled" type="checkbox"
                defaultChecked={masjid.reminder_email_enabled ?? false}
                style={{ width: 18, height: 18, accentColor: 'var(--color-primary-green)' }} />
              <div>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Enable automated reminders</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                  When enabled, emails are sent automatically on the configured day each month.
                </div>
              </div>
            </label>
          </div>

          <button type="submit"
            style={{ background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 10, padding: '12px 28px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
            Save Settings
          </button>
        </form>
      </div>

      {/* Preview + manual trigger */}
      <div style={{ background: 'white', borderRadius: 14, padding: 28, boxShadow: '0 1px 4px rgba(0,0,0,0.06)', marginBottom: 24 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>
              Next Reminder Preview
            </h2>
            <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>
              {unpaidPreview?.length ?? 0} members with unpaid fees and a registered email address
              · {sentThisMonth} emails sent this month
            </p>
          </div>
          <form action={triggerManualReminder}>
            <button type="submit"
              style={{ background: '#1e6b8a', color: 'white', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              ▶ Send Now (test)
            </button>
          </form>
        </div>

        {(unpaidPreview?.length ?? 0) === 0 ? (
          <div style={{ textAlign: 'center', padding: '28px 0', color: 'var(--color-text-secondary)', fontSize: 14 }}>
            ✅ No unpaid members with email addresses this month.
          </div>
        ) : (
          <div style={{ border: '1px solid var(--color-neutral-light)', borderRadius: 10, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f9fafb' }}>
                  {['Member', 'Code', 'Email', 'Amount Due'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '9px 14px', fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(unpaidPreview ?? []).slice(0, 20).map((row, i) => {
                  const m = row.members as any
                  return (
                    <tr key={row.id} style={{ borderTop: i > 0 ? '1px solid #f3f4f6' : undefined }}>
                      <td style={{ padding: '9px 14px', fontWeight: 500 }}>{m?.full_name}</td>
                      <td style={{ padding: '9px 14px', fontSize: 12, color: '#6b7280', fontFamily: 'monospace' }}>{m?.member_code}</td>
                      <td style={{ padding: '9px 14px', fontSize: 12, color: '#6b7280' }}>{m?.email}</td>
                      <td style={{ padding: '9px 14px', fontWeight: 700, color: '#dc2626' }}>LKR {row.amount_due.toLocaleString()}</td>
                    </tr>
                  )
                })}
                {(unpaidPreview?.length ?? 0) > 20 && (
                  <tr><td colSpan={4} style={{ padding: '9px 14px', textAlign: 'center', color: '#9ca3af', fontSize: 12 }}>
                    + {(unpaidPreview?.length ?? 0) - 20} more members
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Send log */}
      <div style={{ background: 'white', borderRadius: 14, padding: 28, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16 }}>Email Log</h2>
        {(logs?.length ?? 0) === 0 ? (
          <p style={{ color: 'var(--color-text-secondary)', fontSize: 14 }}>No emails sent yet.</p>
        ) : (
          <div style={{ border: '1px solid var(--color-neutral-light)', borderRadius: 10, overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ background: '#f9fafb' }}>
                  {['Sent At', 'Member', 'Email', 'Period', 'Status'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '9px 14px', fontWeight: 600, color: '#6b7280', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(logs ?? []).map((log, i) => {
                  const m  = log.members as any
                  const st = log.status === 'sent' ? { bg: '#dcfce7', text: '#15803d' }
                           : log.status === 'failed' ? { bg: '#fee2e2', text: '#dc2626' }
                           : { bg: '#fef3c7', text: '#d97706' }
                  return (
                    <tr key={log.id} style={{ borderTop: i > 0 ? '1px solid #f3f4f6' : undefined }}>
                      <td style={{ padding: '8px 14px', fontSize: 12, color: '#6b7280' }}>
                        {new Date(log.sent_at).toLocaleString('en-LK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      </td>
                      <td style={{ padding: '8px 14px', fontWeight: 500 }}>{m?.full_name ?? '—'}</td>
                      <td style={{ padding: '8px 14px', fontSize: 12, color: '#6b7280' }}>{log.email}</td>
                      <td style={{ padding: '8px 14px', fontSize: 12, color: '#6b7280' }}>
                        {MONTH_NAMES[log.month - 1]} {log.year}
                      </td>
                      <td style={{ padding: '8px 14px' }}>
                        <span style={{ background: st.bg, color: st.text, padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>
                          {log.status.toUpperCase()}
                        </span>
                        {log.error && (
                          <div style={{ fontSize: 10, color: '#dc2626', marginTop: 2 }} title={log.error}>
                            {log.error.slice(0, 60)}
                          </div>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

const labelStyle: React.CSSProperties = { display: 'block', fontSize: 11, fontWeight: 700, color: '#6b7280', marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 }
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #e5e7eb', borderRadius: 8, fontSize: 14, boxSizing: 'border-box' }
const hintStyle:  React.CSSProperties = { fontSize: 11, color: '#9ca3af', marginTop: 5 }

function ordinal(n: number) {
  const s = ['th','st','nd','rd']
  const v = n % 100
  return s[(v - 20) % 10] ?? s[v] ?? s[0]
}
