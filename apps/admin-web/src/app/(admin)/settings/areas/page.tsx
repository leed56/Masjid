import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { getServerT } from '@/lib/i18n/server'
import { createArea, reorderArea } from './actions'
import { DeleteAreaButton } from './DeleteAreaButton'

export default async function AreasSettingsPage() {
  const supabase = await createClient()
  const [{ t, l }, masjidId] = await Promise.all([getServerT(), getActiveMasjidId()])

  const { data: mjRow } = await supabase.from('masjids').select('name').eq('id', masjidId).maybeSingle()
  const masjidName = (mjRow as any)?.name ?? ''

  const { data: areas } = await supabase
    .from('masjid_areas')
    .select('id, name, sort_order')
    .eq('masjid_id', masjidId)
    .order('sort_order')

  const { data: memberCounts } = await supabase
    .from('members')
    .select('area_id')
    .eq('masjid_id', masjidId)
    .not('area_id', 'is', null)

  const countMap: Record<string, number> = {}
  for (const m of memberCounts ?? []) {
    if (m.area_id) countMap[m.area_id] = (countMap[m.area_id] ?? 0) + 1
  }

  const totalAssigned   = Object.values(countMap).reduce((s, n) => s + n, 0)
  const { count: totalMembers } = await supabase
    .from('members')
    .select('*', { count: 'exact', head: true })
    .eq('masjid_id', masjidId)
    .eq('status', 'active')

  return (
    <div style={{ maxWidth: 620 }}>
      <h1 style={{ fontSize: 22, fontWeight: 700, marginBottom: 4 }}>{t('mem_manage_areas')}</h1>
      <p style={{ color: 'var(--color-text-secondary)', fontSize: 14, marginBottom: 24 }}>
        {l(
          `Define how ${masjidName} organizes its mahalla areas — by road, block, apartment, or any grouping you use.`,
          `${masjidName} மஹல்லா பகுதிகளை (வீதி, தொகுதி, அடுக்குமாடி) இங்கே அமைக்கவும். உறுப்பினர்களைப் பதிவு செய்யும்போது பகுதியை ஒதுக்கலாம்.`,
          `${masjidName} මහල්ලා ප්‍රදේශ (පාර, කලාපය, මහල් නිවාස) මෙහි සකසන්න. සාමාජිකයන් ලියාපදිංචි කරන විට ප්‍රදේශය පවරා දිය හැක.`
        )}
      </p>

      <div style={{ display: 'flex', gap: 12, marginBottom: 24 }}>
        <StatChip label={l('Areas defined', 'வரையறுக்கப்பட்ட பகுதிகள்', 'නිර්වචනය කළ ප්‍රදේශ')} value={(areas ?? []).length} color="var(--color-deep-teal)" />
        <StatChip label={l('Members assigned', 'ஒதுக்கப்பட்ட உறுப்பினர்கள்', 'පවරා ඇති සාමාජිකයන්')} value={totalAssigned} color="var(--color-primary-green)" />
        <StatChip label={l('Not yet assigned', 'ஒதுக்கப்படாதவர்கள்', 'තවම පවරා නැති')} value={(totalMembers ?? 0) - totalAssigned} color="var(--color-warning)" />
      </div>

      <div style={{ background: 'white', borderRadius: 12, overflow: 'hidden', boxShadow: '0 1px 4px rgba(0,0,0,0.06)', marginBottom: 20 }}>
        {(areas ?? []).length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--color-text-secondary)' }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>🗺️</div>
            <div style={{ fontWeight: 600, marginBottom: 4 }}>{l('No areas defined yet', 'பகுதிகள் எதுவும் இன்னும் சேர்க்கப்படவில்லை', 'තවම ප්‍රදේශ කිසිවක් එක් කර නොමැත')}</div>
            <div style={{ fontSize: 13 }}>{l('Add your first area below — e.g. "Station Road", "Block A"', 'கீழே உங்கள் முதல் பகுதியைச் சேர்க்கவும் — உ.ம்: "Station Road"', 'පහතින් ඔබේ පළමු ප්‍රදේශය එක් කරන්න — උදා: "Station Road"')}</div>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'var(--color-neutral-light)' }}>
                <th style={th}>{l('Order', 'வரிசை', 'අනුපිළිවෙල')}</th>
                <th style={th}>{t('mem_area')}</th>
                <th style={th}>{t('nav_members')}</th>
                <th style={th}>{l('Actions', 'செயல்கள்', 'ක්‍රියා')}</th>
              </tr>
            </thead>
            <tbody>
              {(areas ?? []).map((area, i) => (
                <tr key={area.id} style={{ borderBottom: '1px solid var(--color-neutral-light)' }}>
                  <td style={{ padding: '10px 14px', width: 60 }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {i > 0 && (
                        <form action={reorderArea.bind(null, area.id, 'up', masjidId)}>
                          <button type="submit" style={orderBtn}>▲</button>
                        </form>
                      )}
                      {i < (areas ?? []).length - 1 && (
                        <form action={reorderArea.bind(null, area.id, 'down', masjidId)}>
                          <button type="submit" style={orderBtn}>▼</button>
                        </form>
                      )}
                    </div>
                  </td>
                  <td style={{ padding: '10px 14px', fontWeight: 600, fontSize: 14 }}>{area.name}</td>
                  <td style={{ padding: '10px 14px' }}>
                    {countMap[area.id] ? (
                      <span style={{ background: '#dcfce7', color: '#16a34a', padding: '2px 10px', borderRadius: 999, fontSize: 12, fontWeight: 700 }}>
                        {countMap[area.id]} {t('gen_members')}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>{l('No members yet', 'உறுப்பினர்கள் இல்லை', 'සාමාජිකයන් නැත')}</span>
                    )}
                  </td>
                  <td style={{ padding: '10px 14px' }}>
                    {!countMap[area.id] ? (
                      <DeleteAreaButton id={area.id} name={area.name} />
                    ) : (
                      <span style={{ fontSize: 11, color: '#9ca3af' }}>{l('Reassign members to delete', 'நீக்க உறுப்பினர்களை மாற்றவும்', 'මැකීමට සාමාජිකයන් මාරු කරන්න')}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div style={{ background: 'white', borderRadius: 12, padding: 20, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
        <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--color-deep-teal)', marginBottom: 14 }}>{l('Add New Area', 'புதிய பகுதி சேர்', 'නව ප්‍රදේශයක් එක් කරන්න')}</div>
        <form action={createArea} style={{ display: 'flex', gap: 10 }}>
          <input type="hidden" name="masjid_id" value={masjidId} />
          <input
            name="name"
            required
            style={{ flex: 1, border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '10px 14px', fontSize: 14 }}
            placeholder={l('e.g. Station Road / Block A', 'உ.ம்: Station Road / Block A', 'උදා: Station Road / Block A')}
          />
          <button type="submit" style={{ background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '10px 20px', fontSize: 14, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' }}>
            + {t('btn_add')}
          </button>
        </form>
        <div style={{ marginTop: 14, padding: 12, background: '#f0fdf4', borderRadius: 8, fontSize: 12, color: '#166534' }}>
          💡 {l(
            'Tip: Add areas in the order your collectors visit them — you can reorder anytime using the ▲▼ buttons above.',
            'குறிப்பு: வசூலிப்பவர்கள் செல்லும் வரிசையில் பகுதிகளைச் சேர்க்கவும் — ▲▼ பொத்தான்கள் மூலம் எப்போது வேண்டுமானாலும் வரிசையை மாற்றலாம்.',
            'ඉඟිය: එකතු කරන්නන් යන අනුපිළිවෙලට ප්‍රදේශ එක් කරන්න — ඉහත ▲▼ බොත්තම් මගින් ඕනෑම වේලාවක පිළිවෙල වෙනස් කළ හැක.'
          )}
        </div>
      </div>
    </div>
  )
}

function StatChip({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div style={{ flex: 1, background: 'white', borderRadius: 10, padding: '12px 16px', borderLeft: `3px solid ${color}`, boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 600 }}>{label.toUpperCase()}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color, marginTop: 2 }}>{value}</div>
    </div>
  )
}

const th: React.CSSProperties = { textAlign: 'left', padding: '9px 14px', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }
const orderBtn: React.CSSProperties = { background: 'var(--color-neutral-light)', border: 'none', borderRadius: 4, padding: '2px 6px', fontSize: 10, cursor: 'pointer', color: 'var(--color-text-secondary)' }
