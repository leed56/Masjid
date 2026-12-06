'use client'
export function PrintButton({ label }: { label: string }) {
  return (
    <button onClick={() => window.print()} style={{ background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '10px 22px', fontSize: 14, fontWeight: 700, cursor: 'pointer' }}>
      🖨 {label}
    </button>
  )
}
