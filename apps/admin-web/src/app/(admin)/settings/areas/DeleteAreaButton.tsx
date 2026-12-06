'use client'

import { useTransition } from 'react'
import { deleteArea } from './actions'

export function DeleteAreaButton({ id, name }: { id: string; name: string }) {
  const [pending, startTransition] = useTransition()

  function handleClick() {
    if (!confirm(`Delete "${name}"?`)) return
    startTransition(async () => { await deleteArea(id) })
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={pending}
      style={{ background: '#fee2e2', color: '#dc2626', border: 'none', borderRadius: 6, padding: '4px 10px', fontSize: 12, cursor: 'pointer', fontWeight: 600, opacity: pending ? 0.5 : 1 }}
    >
      {pending ? '…' : 'Delete'}
    </button>
  )
}
