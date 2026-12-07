import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { WELFARE_CATEGORIES } from '@/components/members/welfare-categories'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'

export default async function MembersPage({
  searchParams,
}: { searchParams: { area?: string; welfare?: string } }) {
  const supabase      = await createClient()
  const [{ lang, t }, masjidId] = await Promise.all([getServerT(), getActiveMasjidId()])
  const areaFilter    = searchParams.area    ?? 'all'
  const welfareFilter = searchParams.welfare ?? ''

  const { data: areas } = await supabase
    .from('masjid_areas').select('id, name').eq('masjid_id', masjidId).order('sort_order')

  let query = supabase
    .from('members')
    .select('id, member_code, full_name, phone, monthly_fee_amount, status, area_id, house_no, building_name, welfare_categories, masjid_areas(name)')
    .eq('masjid_id', masjidId)
    .order('house_no')

  if (areaFilter !== 'all' && areaFilter !== 'unassigned') query = query.eq('area_id', areaFilter)
  if (areaFilter === 'unassigned') query = query.is('area_id', null)
  if (welfareFilter) query = query.contains('welfare_categories', [welfareFilter])

  const { data: members } = await query.limit(300)

  // Count per area for badges
  const { data: allMembersRaw } = await supabase
    .from('members').select('area_id, welfare_categories').eq('masjid_id', masjidId).eq('status', 'active')

  const areaCountMap: Record<string, number> = {}
  const welfareCountMap: Record<string, number> = {}
  for (const m of allMembersRaw ?? []) {
    if (m.area_id) areaCountMap[m.area_id] = (areaCountMap[m.area_id] ?? 0) + 1
    for (const cat of (m.welfare_categories ?? []) as string[]) {
      welfareCountMap[cat] = (welfareCountMap[cat] ?? 0) + 1
    }
  }

  const totalWelfare = Object.values(welfareCountMap).reduce((a, b) => a + b, 0)

  return (
    <div>
      {/* Sub-nav */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {[
          { href: '/members',                  label: t('nav_members') },
          { href: '/members/fees',             label: t('mem_monthly_fees') },
          { href: '/members/unpaid',           label: t('mem_unpaid') },
          { href: '/members/families',         label: t('mem_families') },
          { href: '/members/collector-sheet',  label: `🖨 ${t('mem_collector_sheet')}` },
          { href: '/members/welfare-report',   label: `🤲 ${t('mem_welfare_report')}` },
          { href: '/members/import',           label: `↑ ${t('mem_import_csv')}` },
        ].map(item => (
          <Link key={item.href} href={item.href}
            style={{ padding: '6px 14px', borderRadius: 8, fontSize: 13, fontWeight: 600, background: 'white', border: '1px solid var(--color-neutral-light)', textDecoration: 'none', color: 'var(--color-text-primary)' }}>
            {item.label}
          </Link>
        ))}
      </div>

      <div className="prm-head">
        <div>
          <div className="prm-eyebrow">{t('dash_eyebrow_care')}</div>
          <h1 className="prm-title">{t('nav_members')} <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-secondary)' }}>· {(allMembersRaw ?? []).length} {t('status_active').toLowerCase()}</span></h1>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link href="/settings/areas" style={settingsBtn}>⚙ {t('mem_manage_areas')}</Link>
          <Link href="/members/add"    style={addBtn}>+ {t('mem_add_member')}</Link>
        </div>
      </div>

      {/* Welfare filter — always visible so board can quickly find those who need attention */}
      {totalWelfare > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--color-text-secondary)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>
            {t('mem_welfare_support')}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link href={areaFilter !== 'all' ? `/members?area=${areaFilter}` : '/members'}
              style={{ ...welfareTab, background: !welfareFilter ? '#1a7a4a' : 'white', color: !welfareFilter ? 'white' : '#1a7a4a', borderColor: '#86efac' }}>
              {t('nav_members')}
            </Link>
            {WELFARE_CATEGORIES.map(cat => {
              const count = welfareCountMap[cat.value] ?? 0
              if (!count) return null
              const active = welfareFilter === cat.value
              return (
                <Link key={cat.value}
                  href={`/members?welfare=${cat.value}${areaFilter !== 'all' ? `&area=${areaFilter}` : ''}`}
                  style={{ ...welfareTab, background: active ? cat.badge.text : cat.badge.bg, color: active ? 'white' : cat.badge.text, borderColor: cat.badge.text }}>
                  {cat.icon} {lang === 'ta' ? cat.labelTa : lang === 'si' ? cat.labelSi : cat.label}
                  <span style={{ background: active ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.1)', padding: '1px 6px', borderRadius: 999, fontSize: 11, fontWeight: 700, marginLeft: 4 }}>
                    {count}
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      )}

      {/* Area filter tabs */}
      {(areas ?? []).length > 0 && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          <Link href={welfareFilter ? `/members?welfare=${welfareFilter}` : '/members'}
            style={{ ...areaTab, background: areaFilter === 'all' ? 'var(--color-deep-teal)' : 'white', color: areaFilter === 'all' ? 'white' : 'var(--color-text-secondary)' }}>
            {t('mem_all_areas')}
            <span style={{ ...countBadge, background: areaFilter === 'all' ? 'rgba(255,255,255,0.25)' : 'var(--color-neutral-light)' }}>
              {(allMembersRaw ?? []).length}
            </span>
          </Link>
          {(areas ?? []).map(a => {
            const active = areaFilter === a.id
            const href   = welfareFilter ? `/members?area=${a.id}&welfare=${welfareFilter}` : `/members?area=${a.id}`
            return (
              <Link key={a.id} href={href}
                style={{ ...areaTab, background: active ? 'var(--color-deep-teal)' : 'white', color: active ? 'white' : 'var(--color-text-secondary)' }}>
                {a.name}
                {areaCountMap[a.id] ? (
                  <span style={{ ...countBadge, background: active ? 'rgba(255,255,255,0.25)' : 'var(--color-neutral-light)' }}>
                    {areaCountMap[a.id]}
                  </span>
                ) : null}
              </Link>
            )
          })}
          <Link href={welfareFilter ? `/members?area=unassigned&welfare=${welfareFilter}` : '/members?area=unassigned'}
            style={{ ...areaTab, background: areaFilter === 'unassigned' ? '#d97706' : 'white', color: areaFilter === 'unassigned' ? 'white' : '#d97706', borderColor: '#fcd34d' }}>
            {t('mem_unassigned')}
          </Link>
        </div>
      )}

      {/* No areas hint */}
      {(areas ?? []).length === 0 && (
        <div style={{ background: '#fef3c7', border: '1px solid #fcd34d', borderRadius: 10, padding: 14, marginBottom: 20, fontSize: 13, color: '#92400e' }}>
          ⚠ {t('mem_no_areas_hint')}{' '}
          <Link href="/settings/areas" style={{ color: '#92400e', fontWeight: 700 }}>{t('mem_set_up_areas')} →</Link>
        </div>
      )}

      {/* Active filter summary */}
      {(welfareFilter || areaFilter !== 'all') && (
        <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, padding: '8px 14px', marginBottom: 16, fontSize: 13, color: '#166534', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            {t('gen_show_members')} {(members ?? []).length} {t('gen_members')}
            {welfareFilter && <> · <strong>{WELFARE_CATEGORIES.find(c => c.value === welfareFilter)?.label}</strong></>}
            {areaFilter !== 'all' && areaFilter !== 'unassigned' && <> · {t('mem_area')} <strong>{(areas ?? []).find(a => a.id === areaFilter)?.name}</strong></>}
          </span>
          <Link href="/members" style={{ fontSize: 12, color: '#166534', fontWeight: 700 }}>{t('gen_clear_filter')}</Link>
        </div>
      )}

      {/* Members table */}
      <div className="dash-card table-wrap" style={{ padding: 0 }}>
        <table className="prm-table">
          <thead>
            <tr>
              {[t('mem_member_code'), t('mem_full_name'), t('dash_eyebrow_care'), t('mem_area'), t('mem_location'), t('mem_phone'), t('mem_status')].map(h => (
                <th key={h} className="prm-th">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(members ?? []).map((m) => {
              const area     = (Array.isArray(m.masjid_areas) ? m.masjid_areas[0] : m.masjid_areas) as { name: string } | null
              const location = [m.house_no, m.building_name].filter(Boolean).join(', ')
              const cats     = (m.welfare_categories ?? []) as string[]
              return (
                <tr key={m.id}>
                  <td style={td}><span style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{m.member_code}</span></td>
                  <td style={{ ...td, fontWeight: 600 }}>
                    <Link href={`/members/${m.id}`} style={{ color: 'var(--color-primary-green)', textDecoration: 'none' }}>{m.full_name}</Link>
                  </td>
                  <td style={td}>
                    {cats.length > 0 ? (
                      <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                        {cats.map(c => {
                          const cat = WELFARE_CATEGORIES.find(x => x.value === c)
                          if (!cat) return null
                          return (
                            <span key={c} title={cat.description}
                              style={{ background: cat.badge.bg, color: cat.badge.text, padding: '2px 7px', borderRadius: 999, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap' }}>
                              {cat.icon} {lang === 'ta' ? cat.labelTa : lang === 'si' ? cat.labelSi : cat.label}
                            </span>
                          )
                        })}
                      </div>
                    ) : <span style={{ color: '#d1d5db', fontSize: 11 }}>—</span>}
                  </td>
                  <td style={td}>
                    {area
                      ? <span style={{ background: '#e0f2fe', color: '#0369a1', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 700 }}>{area.name}</span>
                      : <span style={{ color: '#d97706', fontSize: 11 }}>—</span>
                    }
                  </td>
                  <td style={{ ...td, fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    {location || '—'}
                  </td>
                  <td style={{ ...td, color: 'var(--color-text-secondary)', fontSize: 13 }}>{m.phone ?? '—'}</td>
                  <td style={td}><StatusBadge status={m.status} /></td>
                </tr>
              )
            })}
            {(members ?? []).length === 0 && (
              <tr>
                <td colSpan={7} style={{ padding: 48, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
                  No members found for the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, [string, string]> = {
    active:   ['#dcfce7', '#166534'],
    inactive: ['#f3f4f6', '#6b7280'],
    exempted: ['#fef3c7', '#92400e'],
    deceased: ['#fee2e2', '#991b1b'],
    moved:    ['#e0f2fe', '#0369a1'],
  }
  const [bg, color] = map[status] ?? ['#f3f4f6', '#374151']
  return <span style={{ background: bg, color, padding: '2px 10px', borderRadius: 999, fontSize: 12, fontWeight: 600 }}>{status}</span>
}

const td: React.CSSProperties       = { padding: '11px 14px', verticalAlign: 'middle' }
const areaTab: React.CSSProperties  = { padding: '6px 14px', borderRadius: 20, fontSize: 13, fontWeight: 600, textDecoration: 'none', border: '1px solid var(--color-neutral-light)', display: 'flex', alignItems: 'center', gap: 6 }
const welfareTab: React.CSSProperties = { padding: '5px 12px', borderRadius: 20, fontSize: 12, fontWeight: 700, textDecoration: 'none', border: '1px solid', display: 'flex', alignItems: 'center', gap: 4 }
const countBadge: React.CSSProperties = { fontSize: 11, padding: '1px 6px', borderRadius: 999, fontWeight: 700 }
const addBtn: React.CSSProperties    = { background: 'var(--color-primary-green)', color: 'white', padding: '9px 18px', borderRadius: 8, textDecoration: 'none', fontSize: 13, fontWeight: 600 }
const settingsBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', padding: '9px 14px', borderRadius: 8, textDecoration: 'none', fontSize: 13 }
