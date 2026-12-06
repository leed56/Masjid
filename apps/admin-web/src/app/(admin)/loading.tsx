export default function AdminLoading() {
  return (
    <div style={{ padding: 20 }}>
      <div style={{ height: 130, borderRadius: 18, background: '#e5e7eb', marginBottom: 18, opacity: 0.6 }} />
      <div className="dash-grid" style={{ marginBottom: 18 }}>
        {[1, 2, 3, 4].map(i => (
          <div key={i} style={{ height: 110, borderRadius: 14, background: '#e5e7eb', opacity: 0.55 }} />
        ))}
      </div>
      <div style={{ height: 220, borderRadius: 14, background: '#e5e7eb', opacity: 0.45 }} />
    </div>
  )
}
