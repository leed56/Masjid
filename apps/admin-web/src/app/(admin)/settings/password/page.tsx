'use client'

import { useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useLanguage } from '@/lib/i18n/LanguageContext'

export default function ChangePasswordPage() {
  const supabase = createClient()
  const { t, l } = useLanguage()
  const [currentPw, setCurrentPw] = useState('')
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setMsg(null)
    if (pw.length < 8) { setMsg({ type: 'err', text: 'Password must be at least 8 characters.' }); return }
    if (pw !== confirm) { setMsg({ type: 'err', text: 'Passwords do not match.' }); return }

    setLoading(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user?.email) {
      setLoading(false)
      setMsg({ type: 'err', text: 'Not signed in.' })
      return
    }
    if (user.email.toLowerCase() === 'admin@noor.lk') {
      setLoading(false)
      setMsg({ type: 'err', text: 'Password changes are disabled in Demo Mode.' })
      return
    }

    // Re-verify current password before allowing password change
    const { error: verifyErr } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPw,
    })
    if (verifyErr) {
      setLoading(false)
      setMsg({ type: 'err', text: 'Current password is incorrect.' })
      return
    }

    const { error } = await supabase.auth.updateUser({ password: pw })
    setLoading(false)
    if (error) { setMsg({ type: 'err', text: error.message }); return }
    setCurrentPw(''); setPw(''); setConfirm('')
    setMsg({ type: 'ok', text: 'Password updated successfully.' })
  }

  return (
    <div style={{ maxWidth: 640 }}>
      <Link href="/settings" style={{ color: 'var(--color-text-secondary)', fontSize: 13, textDecoration: 'none' }}>← {t('nav_settings')}</Link>
      <h1 style={{ fontSize: 22, fontWeight: 700, margin: '8px 0 4px' }}>{l('Change Password', 'கடவுச்சொல் மாற்று', 'මුරපදය වෙනස් කරන්න')}</h1>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: 14, marginBottom: 22 }}>
        {l(
          "Set a new password for your account. You'll stay logged in on this device.",
          'உங்கள் கணக்கிற்கு புதிய கடவுச்சொல்லை அமைக்கவும். இந்த சாதனத்தில் நீங்கள் தொடர்ந்து உள்நுழைந்திருப்பீர்கள்.',
          'ඔබගේ ගිණුම සඳහා නව මුරපදයක් සකසන්න. ඔබ මෙම උපාංගයේ දිගටම පිවිසී සිටිනු ඇත.'
        )}
      </p>

      <div style={{ background: 'white', borderRadius: 12, padding: 24, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        {msg && (
          <div style={{
            background: msg.type === 'ok' ? '#dcfce7' : '#fee2e2',
            border: `1px solid ${msg.type === 'ok' ? '#86efac' : '#fca5a5'}`,
            color: msg.type === 'ok' ? '#166534' : '#991b1b',
            borderRadius: 8, padding: '10px 14px', fontSize: 13, fontWeight: 600, marginBottom: 16,
          }}>
            {msg.type === 'ok' ? '✓ ' : '⚠ '}{msg.text}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <Field label={l('Current Password', 'தற்போதைய கடவுச்சொல்', 'වත්මන් මුරපදය')}>
            <input type={show ? 'text' : 'password'} value={currentPw} onChange={e => setCurrentPw(e.target.value)} required style={inp} />
          </Field>
          <Field label={l('New Password', 'புதிய கடவுச்சொல்', 'නව මුරපදය')}>
            <input type={show ? 'text' : 'password'} value={pw} onChange={e => setPw(e.target.value)} required minLength={8} style={inp} placeholder={l('min 8 characters', 'குறைந்தது 8 எழுத்துக்கள்', 'අවම අක්ෂර 8')} />
          </Field>
          <Field label={l('Confirm New Password', 'புதிய கடவுச்சொல்லை உறுதிப்படுத்து', 'නව මුරපදය තහවුරු කරන්න')}>
            <input type={show ? 'text' : 'password'} value={confirm} onChange={e => setConfirm(e.target.value)} required style={inp} />
          </Field>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)' }}>
            <input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> {l('Show passwords', 'கடவுச்சொற்களைக் காட்டு', 'මුරපද පෙන්වන්න')}
          </label>
          <button type="submit" disabled={loading} style={{ background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '11px', fontSize: 14, fontWeight: 700, cursor: 'pointer', opacity: loading ? 0.6 : 1 }}>
            {loading ? t('gen_saving') : l('Update Password', 'கடவுச்சொல்லைப் புதுப்பி', 'මුරපදය යාවත්කාලීන කරන්න')}
          </button>
        </form>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
      <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>{label}</label>
      {children}
    </div>
  )
}
const inp: React.CSSProperties = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '10px 12px', fontSize: 14, width: '100%', background: 'white' }
