'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { formatLKR } from '@masjidhub/utils'
import { MONTH_NAMES } from '@masjidhub/config'
import { useT, useL } from '@/lib/i18n/LanguageContext'
import { markReminderSent, markAllRemindersSent } from './actions'

interface FeeRow {
  id: string
  amount_due: number
  amount_paid: number
  status: string
  reminder_sent_at: string | null
  reminder_count: number
  members: {
    id: string
    full_name: string
    member_code: string
    phone: string | null
    whatsapp: string | null
    house_no: string | null
    building_name: string | null
    masjid_areas: { name: string } | null
  } | null
}

interface Props {
  fees: FeeRow[]
  year: number
  month: number
  monthLabel: string
  masjidName: string
}

function buildWaLink(phone: string, message: string) {
  const digits = phone.replace(/\D/g, '')
  // Sri Lanka: strip leading 0, prepend 94
  const intl = digits.startsWith('94') ? digits : `94${digits.replace(/^0/, '')}`
  return `https://wa.me/${intl}?text=${encodeURIComponent(message)}`
}

function buildMessage(memberName: string, amount: number, monthLabel: string, masjidName: string) {
  return `Assalamu Alaikum ${memberName},\n\nThis is a kind reminder that your monthly fee of ${formatLKR(amount)} for ${monthLabel} is due.\n\nPlease arrange payment at your earliest convenience.\n\nJazakAllahu Khayran,\n${masjidName}`
}

export function RemindersClient({ fees, year, month, monthLabel, masjidName }: Props) {
  const router = useRouter()
  const t = useT()
  const l = useL()
  const [pending, startTransition] = useTransition()
  const [customMsg, setCustomMsg] = useState('')
  const [copied, setCopied]       = useState(false)
  const [sentSet, setSentSet]     = useState<Set<string>>(new Set())

  const withContact = fees.filter(f => f.members?.whatsapp || f.members?.phone)
  const noContact   = fees.filter(f => !f.members?.whatsapp && !f.members?.phone)

  const notYetSent  = fees.filter(f => !f.reminder_sent_at && !sentSet.has(f.id))
  const alreadySent = fees.filter(f => f.reminder_sent_at || sentSet.has(f.id))

  function getMsg(f: FeeRow) {
    if (customMsg.trim()) return customMsg
      .replace(/\{name\}/g,   f.members?.full_name ?? '')
      .replace(/\{amount\}/g, formatLKR(f.amount_due - f.amount_paid))
      .replace(/\{month\}/g,  monthLabel)
      .replace(/\{masjid\}/g, masjidName)
    return buildMessage(f.members?.full_name ?? '', f.amount_due - f.amount_paid, monthLabel, masjidName)
  }

  function openWhatsApp(f: FeeRow) {
    const num = f.members?.whatsapp || f.members?.phone
    if (!num) return
    window.open(buildWaLink(num, getMsg(f)), '_blank')
    startTransition(async () => {
      await markReminderSent(f.id)
      setSentSet(prev => new Set([...prev, f.id]))
    })
  }

  function copyAllNumbers() {
    const nums = withContact.map(f => f.members?.whatsapp || f.members?.phone).filter(Boolean).join('\n')
    navigator.clipboard.writeText(nums ?? '')
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  async function sendAllReminders() {
    const ids = notYetSent.map(f => f.id)
    startTransition(async () => {
      await markAllRemindersSent(ids)
      setSentSet(prev => new Set([...prev, ...ids]))
    })
  }

  const now = new Date()

  return (
    <div>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 800, marginBottom: 4 }}>{t('rem_title')}</h1>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)', margin: 0 }}>
            {l('Send WhatsApp reminders to members with unpaid fees', 'கட்டணம் செலுத்தாத உறுப்பினர்களுக்கு WhatsApp நினைவூட்டல்களை அனுப்பவும்', 'ගාස්තු නොගෙවූ සාමාජිකයන්ට WhatsApp සිහිකැඳවීම් යවන්න')}
          </p>
        </div>
        {/* Month selector */}
        <form method="GET" style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <select name="month" style={sel} defaultValue={month}>
            {MONTH_NAMES.map((m, i) => <option key={i + 1} value={i + 1}>{m}</option>)}
          </select>
          <select name="year" style={sel} defaultValue={year}>
            {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
          <button type="submit" style={filterBtn}>{t('btn_filter')}</button>
        </form>
      </div>

      {/* Stats bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 20 }}>
        <StatChip label={t('mem_unpaid')}     value={fees.length}        color="#dc2626" />
        <StatChip label={t('rem_with_wa')}    value={withContact.length} color="#16a34a" />
        <StatChip label={t('rem_reminded')}   value={alreadySent.length} color="#d97706" />
        <StatChip label={t('rem_pending')}    value={notYetSent.length}  color="#6b7280" />
      </div>

      {/* Message template editor */}
      <div style={{ background: 'white', borderRadius: 12, padding: 20, marginBottom: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 10 }}>
          {t('rem_template')}
          <span style={{ fontSize: 11, fontWeight: 400, color: 'var(--color-text-secondary)', marginLeft: 10 }}>
            Use {'{name}'}, {'{amount}'}, {'{month}'}, {'{masjid}'} as placeholders
          </span>
        </div>
        <textarea
          value={customMsg}
          onChange={e => setCustomMsg(e.target.value)}
          placeholder={buildMessage('{name}', 0, monthLabel, masjidName).replace('LKR 0.00', '{amount}')}
          style={{ width: '100%', height: 110, border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '10px 12px', fontSize: 13, resize: 'vertical', fontFamily: 'inherit', lineHeight: 1.6 }}
        />
        <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
          <button onClick={copyAllNumbers} style={secondaryBtn}>
            {copied ? '✓ Copied!' : `📋 ${t('rem_copy_numbers')} (${withContact.length})`}
          </button>
          {notYetSent.length > 0 && (
            <button onClick={sendAllReminders} disabled={pending}
              style={{ ...primaryBtn, background: '#d97706' }}>
              {pending ? t('gen_saving') : `✓ ${t('rem_mark_all')} (${notYetSent.length})`}
            </button>
          )}
        </div>
      </div>

      {fees.length === 0 && (
        <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 12, padding: 40, textAlign: 'center' }}>
          <div style={{ fontSize: 32, marginBottom: 8 }}>✅</div>
          <div style={{ fontWeight: 700, fontSize: 16, color: '#166534' }}>{l(`All paid for ${monthLabel}!`, `${monthLabel} மாதத்திற்கு அனைவரும் செலுத்திவிட்டனர்!`, `${monthLabel} සඳහා සියල්ල ගෙවා ඇත!`)}</div>
          <div style={{ fontSize: 13, color: '#16a34a', marginTop: 4 }}>{l('No outstanding fees this month.', 'இம்மாதம் நிலுவை கட்டணங்கள் எதுவும் இல்லை.', 'මෙම මාසයේ හිඟ ගාස්තු නොමැත.')}</div>
        </div>
      )}

      {/* Members with contact */}
      {withContact.length > 0 && (
        <div style={{ background: 'white', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', marginBottom: 16 }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--color-neutral-light)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>
              Members with WhatsApp / Phone
              <span style={{ marginLeft: 8, background: '#dcfce7', color: '#16a34a', padding: '2px 8px', borderRadius: 999, fontSize: 12 }}>{withContact.length}</span>
            </span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: 'var(--color-light-cream)' }}>
                {[l('Member', 'உறுப்பினர்', 'සාමාජිකයා'), t('mem_area'), l('Outstanding', 'நிலுவை', 'හිඟය'), l('Last Reminded', 'கடைசி நினைவூட்டல்', 'අවසන් සිහිකැඳවීම'), l('Times', 'முறை', 'වාර'), l('Action', 'செயல்', 'ක්‍රියාව')].map(h => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {withContact.map((f, i) => {
                const m          = f.members!
                const contact    = m.whatsapp || m.phone
                const balance    = f.amount_due - f.amount_paid
                const isSent     = sentSet.has(f.id) || !!f.reminder_sent_at
                const sentTime   = sentSet.has(f.id) ? 'Just now' : f.reminder_sent_at
                  ? new Date(f.reminder_sent_at).toLocaleDateString('en-LK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
                  : null
                const area = (m.masjid_areas as any)?.name

                return (
                  <tr key={f.id} style={{ borderTop: i > 0 ? '1px solid var(--color-neutral-light)' : undefined, background: isSent ? '#fafff9' : undefined }}>
                    <td style={td}>
                      <div style={{ fontWeight: 600 }}>{m.full_name}</div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>
                        {m.member_code} · {m.whatsapp ? '💬 ' + m.whatsapp : '📞 ' + m.phone}
                      </div>
                    </td>
                    <td style={{ ...td, fontSize: 12 }}>
                      {area && <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{area}</span>}
                      {m.house_no && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 3 }}>{m.house_no}{m.building_name ? ', ' + m.building_name : ''}</div>}
                    </td>
                    <td style={td}>
                      <span style={{ fontWeight: 700, color: '#dc2626' }}>{formatLKR(balance)}</span>
                      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{f.status}</div>
                    </td>
                    <td style={{ ...td, fontSize: 12, color: isSent ? '#16a34a' : 'var(--color-text-secondary)' }}>
                      {sentTime ?? <span style={{ color: '#d1d5db' }}>Never</span>}
                    </td>
                    <td style={{ ...td, fontSize: 13, fontWeight: 700, color: 'var(--color-text-secondary)' }}>
                      {(f.reminder_count ?? 0) + (sentSet.has(f.id) && !f.reminder_sent_at ? 1 : 0)}
                    </td>
                    <td style={td}>
                      <button
                        onClick={() => openWhatsApp(f)}
                        style={{ background: '#25d366', color: 'white', border: 'none', borderRadius: 8, padding: '7px 14px', fontSize: 13, fontWeight: 700, cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="white"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                        {isSent ? t('rem_send_again') : t('rem_send')}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Members without contact */}
      {noContact.length > 0 && (
        <div style={{ background: 'white', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
          <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--color-neutral-light)', display: 'flex', gap: 10, alignItems: 'center' }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>No Contact Number</span>
            <span style={{ background: '#fee2e2', color: '#dc2626', padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>{noContact.length}</span>
            <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>— visit or send via family member</span>
          </div>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: 'var(--color-light-cream)' }}>
                {['Member', 'Code', 'Area', 'Outstanding', 'Edit'].map(h => (
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {noContact.map((f, i) => {
                const m    = f.members!
                const area = (m.masjid_areas as any)?.name
                return (
                  <tr key={f.id} style={{ borderTop: i > 0 ? '1px solid var(--color-neutral-light)' : undefined }}>
                    <td style={{ ...td, fontWeight: 600 }}>{m.full_name}</td>
                    <td style={{ ...td, fontSize: 12, color: 'var(--color-text-secondary)' }}>{m.member_code}</td>
                    <td style={td}>{area ? <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{area}</span> : '—'}</td>
                    <td style={{ ...td, fontWeight: 700, color: '#dc2626' }}>{formatLKR(f.amount_due - f.amount_paid)}</td>
                    <td style={td}>
                      <a href={`/members/${m.id}/edit`} style={{ fontSize: 12, color: 'var(--color-primary-green)', fontWeight: 600 }}>Add number →</a>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function StatChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ background: 'white', borderRadius: 10, padding: '14px 18px', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', borderLeft: `3px solid ${color}` }}>
      <div style={{ fontSize: 24, fontWeight: 800, color }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 3, fontWeight: 600 }}>{label}</div>
    </div>
  )
}

const sel: React.CSSProperties        = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '8px 12px', fontSize: 13, background: 'white' }
const filterBtn: React.CSSProperties  = { background: 'var(--color-deep-teal)', color: 'white', border: 'none', borderRadius: 8, padding: '8px 16px', fontSize: 13, cursor: 'pointer' }
const primaryBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }
const secondaryBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 18px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }
const td: React.CSSProperties         = { padding: '12px 16px', verticalAlign: 'middle' }
