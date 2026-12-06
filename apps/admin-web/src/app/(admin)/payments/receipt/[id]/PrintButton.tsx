'use client'

export function PrintButton() {
  return (
    <button
      onClick={() => window.print()}
      style={{
        background: 'var(--color-deep-teal)',
        color: 'white',
        border: 'none',
        borderRadius: 8,
        padding: '10px 22px',
        fontSize: 14,
        fontWeight: 700,
        cursor: 'pointer',
      }}
    >
      🖨 Print Receipt
    </button>
  )
}
