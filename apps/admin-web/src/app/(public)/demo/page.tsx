export const metadata = {
  title: 'MasjidHub LK — Live Demo',
  description: 'Step inside a fully-loaded demo masjid. No sign-up, no password.',
}

const LOGO = 'https://htvaporsitmqrpufhvzs.supabase.co/storage/v1/object/public/masjid-logos/aaaaaaaa-0000-0000-0000-000000000001/logo.png?v=1'

const CHIPS = ['Members', 'Collections', 'Funds', 'Expenses', 'Salaries', 'Jumma & Ramadan', 'Reports']

export default function DemoLanding() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '32px 20px', textAlign: 'center', color: 'white',
      background: 'radial-gradient(1200px 600px at 50% -10%, #14795f 0%, #0d5947 38%, #073a30 100%)',
    }}>
      <div style={{ width: '100%', maxWidth: 580, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

        {/* Logo */}
        <div style={{
          width: 132, height: 132, borderRadius: '50%', background: 'rgba(255,255,255,0.06)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 40px rgba(0,0,0,0.35), inset 0 0 0 1px rgba(201,162,39,0.4)', marginBottom: 26,
        }}>
          <img src={LOGO} alt="Masjid Al-Noor" style={{ width: 116, height: 116, objectFit: 'contain', borderRadius: '50%' }} />
        </div>

        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: 2.5, textTransform: 'uppercase', color: '#e9c46a', marginBottom: 14 }}>
          Live Interactive Demo
        </div>

        <h1 style={{ fontSize: 'clamp(30px, 6vw, 46px)', fontWeight: 800, lineHeight: 1.1, letterSpacing: '-1px', margin: 0 }}>
          Everything your masjid<br />needs, in one place.
        </h1>

        <p style={{ fontSize: 16, lineHeight: 1.65, color: 'rgba(255,255,255,0.8)', margin: '18px 0 6px', maxWidth: 480 }}>
          Members, donations, expenses, salaries, Jumma &amp; Ramadan programmes — every part of
          your masjid in one elegant dashboard. Step inside a fully-loaded demo.
        </p>

        {/* Enter button */}
        <a href="/demo/enter" style={{
          marginTop: 26, display: 'inline-block', textDecoration: 'none',
          background: 'linear-gradient(180deg, #e9c46a, #d4a82a)', color: '#0d3a2e',
          borderRadius: 999, padding: '16px 42px', fontSize: 17, fontWeight: 800,
          letterSpacing: '0.2px', boxShadow: '0 10px 30px rgba(212,168,42,0.4)',
        }}>
          Enter the Demo&nbsp;&nbsp;→
        </a>

        <div style={{ fontSize: 13, color: 'rgba(255,255,255,0.6)', marginTop: 16, fontWeight: 500 }}>
          No sign-up · No password · Explore freely
        </div>

        {/* Feature chips */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 34, maxWidth: 520 }}>
          {CHIPS.map(c => (
            <span key={c} style={{
              fontSize: 12.5, fontWeight: 600, color: 'rgba(255,255,255,0.85)',
              background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.14)',
              padding: '6px 13px', borderRadius: 999,
            }}>{c}</span>
          ))}
        </div>

        <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.45)', marginTop: 40, letterSpacing: 0.5 }}>
          Powered by <strong style={{ color: 'rgba(255,255,255,0.7)' }}>MasjidHub&nbsp;LK</strong>
        </div>
      </div>
    </div>
  )
}
