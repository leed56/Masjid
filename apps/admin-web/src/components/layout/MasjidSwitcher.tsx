'use client'

import { setActiveMasjid } from '@/lib/masjid-actions'

export function MasjidSwitcher({ masjids, activeId }: {
  masjids: { id: string; name: string; parent_masjid_id: string | null }[]
  activeId: string
}) {
  return (
    <form action={setActiveMasjid} style={{ display: 'flex', alignItems: 'center' }}>
      <span style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginRight: 6 }}>🕌</span>
      <select
        name="masjid_id"
        defaultValue={activeId}
        onChange={e => e.currentTarget.form?.requestSubmit()}
        style={{
          border: '1px solid var(--color-neutral-light)', borderRadius: 8,
          padding: '6px 10px', fontSize: 13, fontWeight: 600, background: 'white',
          maxWidth: 200, cursor: 'pointer',
        }}
      >
        {masjids.map(m => (
          <option key={m.id} value={m.id}>{m.parent_masjid_id ? `↳ ${m.name}` : m.name}</option>
        ))}
      </select>
    </form>
  )
}
