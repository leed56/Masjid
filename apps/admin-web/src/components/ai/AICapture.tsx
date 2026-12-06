'use client'

import { useState, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { chatWithAssistant, type ChatMsg } from '@/lib/ai-chat'

const SUGGESTIONS = [
  "Show this month's stats",
  'Add a member named …',
  'Upload my member list 📷',
]

export function AICapture() {
  const [open, setOpen]   = useState(false)
  const [msgs, setMsgs]   = useState<ChatMsg[]>([])
  const [input, setInput] = useState('')
  const [pending, setPending] = useState<{ data: string; mime: string; preview: string } | null>(null)
  const [busy, setBusy]   = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const endRef  = useRef<HTMLDivElement>(null)
  const router  = useRouter()

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [msgs, busy])

  // Downscale/compress an image in-browser so uploads are fast & cheap.
  function shrink(file: File): Promise<{ data: string; mime: string; preview: string }> {
    return new Promise((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => {
        const im = new Image()
        im.onload = () => {
          const MAX = 1600
          let { width, height } = im
          if (width > MAX || height > MAX) { const s = MAX / Math.max(width, height); width = Math.round(width * s); height = Math.round(height * s) }
          const c = document.createElement('canvas'); c.width = width; c.height = height
          c.getContext('2d')!.drawImage(im, 0, 0, width, height)
          const url = c.toDataURL('image/jpeg', 0.72)
          resolve({ data: url.split(',')[1] ?? '', mime: 'image/jpeg', preview: url })
        }
        im.onerror = reject; im.src = r.result as string
      }
      r.onerror = reject; r.readAsDataURL(file)
    })
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; if (!file) return
    try { setPending(await shrink(file)) } catch { /* ignore */ }
    if (fileRef.current) fileRef.current.value = ''
  }

  async function send(text: string) {
    if ((!text.trim() && !pending) || busy) return
    const userMsg: ChatMsg = { role: 'user', text: text.trim(), image: pending ? { data: pending.data, mime: pending.mime } : undefined }
    const preview = pending?.preview
    const next = [...msgs, userMsg]
    setMsgs(next.map((m, i) => i === next.length - 1 && preview ? ({ ...m, _preview: preview } as any) : m))
    setInput(''); setPending(null); setBusy(true)

    // Send history; strip old images to keep each call small (server only needs the latest)
    const payload: ChatMsg[] = next.map((m, i) => i === next.length - 1 ? m : { role: m.role, text: m.text })
    const res = await chatWithAssistant(payload)
    setBusy(false)
    setMsgs(m => [...m, { role: 'assistant', text: res.error ? `⚠ ${res.error}` : (res.reply ?? '…') }])
    if (res.changed) router.refresh()
  }

  return (
    <>
      <button onClick={() => setOpen(true)} aria-label="AI Assistant"
        style={{ position: 'fixed', right: 20, bottom: 20, zIndex: 60, width: 56, height: 56, borderRadius: '50%', border: 'none', cursor: 'pointer',
          background: 'linear-gradient(135deg,#0F5E6B,#1A7A4A)', color: 'white', boxShadow: '0 8px 24px rgba(15,94,107,0.4)', fontSize: 24, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        ✨
      </button>

      {!open ? null : (
        <div style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'rgba(17,24,39,0.45)', display: 'flex', justifyContent: 'flex-end' }} onClick={() => setOpen(false)}>
          <div onClick={e => e.stopPropagation()} style={{ width: 'min(440px,100%)', height: '100%', background: '#f7f6f1', display: 'flex', flexDirection: 'column', boxShadow: '-8px 0 32px rgba(0,0,0,0.2)' }}>
            {/* Header */}
            <div style={{ background: 'linear-gradient(125deg,#0F5E6B,#1A7A4A)', color: 'white', padding: '16px 18px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', opacity: 0.85 }}>AI Assistant</div>
                <div style={{ fontSize: 16, fontWeight: 800, marginTop: 2 }}>Ask, add, or upload</div>
              </div>
              <button onClick={() => setOpen(false)} style={{ background: 'rgba(255,255,255,0.15)', border: 'none', color: 'white', borderRadius: 8, width: 32, height: 32, cursor: 'pointer', fontSize: 16 }}>✕</button>
            </div>

            {/* Thread */}
            <div style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 12 }}>
              {msgs.length === 0 && (
                <div style={{ color: '#6b7280', fontSize: 13 }}>
                  <p style={{ marginBottom: 12, lineHeight: 1.6 }}>
                    Hi! I can <strong>add members</strong>, <strong>read a photo of your register / Excel sheet</strong> and import everyone, and <strong>answer questions</strong> about your masjid&apos;s numbers. Try:
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {SUGGESTIONS.map(s => (
                      <button key={s} onClick={() => s.includes('📷') ? fileRef.current?.click() : send(s)}
                        style={{ textAlign: 'left', background: 'white', border: '1px solid #e8e8e3', borderRadius: 10, padding: '10px 12px', fontSize: 13, cursor: 'pointer', color: '#111' }}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {msgs.map((m, i) => (
                <div key={i} style={{ alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start', maxWidth: '85%' }}>
                  {(m as any)._preview && <img src={(m as any)._preview} alt="" style={{ width: '100%', borderRadius: 12, marginBottom: 6, maxHeight: 180, objectFit: 'cover' }} />}
                  {m.text && (
                    <div style={{ background: m.role === 'user' ? 'var(--color-primary-green)' : 'white', color: m.role === 'user' ? 'white' : '#111',
                      padding: '10px 13px', borderRadius: 14, fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap', boxShadow: m.role === 'user' ? 'none' : '0 1px 4px rgba(0,0,0,0.06)' }}>
                      {m.text}
                    </div>
                  )}
                </div>
              ))}
              {busy && <div style={{ alignSelf: 'flex-start', background: 'white', padding: '10px 14px', borderRadius: 14, fontSize: 14, color: '#6b7280', boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>Thinking…</div>}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <div style={{ borderTop: '1px solid #e8e8e3', background: 'white', padding: 12 }}>
              {pending && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <img src={pending.preview} alt="" style={{ width: 44, height: 44, borderRadius: 8, objectFit: 'cover' }} />
                  <span style={{ fontSize: 12, color: '#6b7280', flex: 1 }}>Photo attached — add a note or just send</span>
                  <button onClick={() => setPending(null)} style={{ background: 'none', border: 'none', color: '#dc2626', cursor: 'pointer', fontSize: 16 }}>✕</button>
                </div>
              )}
              <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                <input ref={fileRef} type="file" accept="image/*" capture="environment" onChange={onFile} style={{ display: 'none' }} />
                <button onClick={() => fileRef.current?.click()} aria-label="Attach photo"
                  style={{ background: '#f0f0eb', border: '1px solid #e8e8e3', borderRadius: 10, width: 40, height: 40, cursor: 'pointer', fontSize: 18, flexShrink: 0 }}>📷</button>
                <textarea value={input} onChange={e => setInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input) } }}
                  placeholder="Message… e.g. add Ahmed Khan, 077… , Block A"
                  rows={1}
                  style={{ flex: 1, resize: 'none', border: '1px solid #e5e7eb', borderRadius: 12, padding: '10px 12px', fontSize: 14, maxHeight: 120, fontFamily: 'inherit' }} />
                <button onClick={() => send(input)} disabled={busy || (!input.trim() && !pending)}
                  style={{ background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 12, width: 40, height: 40, cursor: 'pointer', fontSize: 18, flexShrink: 0, opacity: (busy || (!input.trim() && !pending)) ? 0.5 : 1 }}>↑</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
