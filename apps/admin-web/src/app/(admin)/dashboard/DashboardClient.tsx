'use client'

import Link from 'next/link'
import { formatLKR, formatDate } from '@masjidhub/utils'
import { WELFARE_CATEGORIES } from '@/components/members/MemberForm'
import { useT, useLanguage } from '@/lib/i18n/LanguageContext'

const TA_MONTHS: Record<string, string> = {
  January: 'ஜனவரி', February: 'பிப்ரவரி', March: 'மார்ச்', April: 'ஏப்ரல்',
  May: 'மே', June: 'ஜூன்', July: 'ஜூலை', August: 'ஆகஸ்ட்',
  September: 'செப்டம்பர்', October: 'அக்டோபர்', November: 'நவம்பர்', December: 'டிசம்பர்',
}
const SI_MONTHS: Record<string, string> = {
  January: 'ජනවාරි', February: 'පෙබරවාරි', March: 'මාර්තු', April: 'අප්‍රේල්',
  May: 'මැයි', June: 'ජූනි', July: 'ජූලි', August: 'අගෝස්තු',
  September: 'සැප්තැම්බර්', October: 'ඔක්තෝබර්', November: 'නොවැම්බර්', December: 'දෙසැම්බර්',
}

interface Props {
  totalMembers:       number
  totalFundBalance:   number
  pendingSlips:       number
  totalWelfare:       number
  feeRows:            { status: string; amount_due: number; amount_paid: number }[]
  funds:              { name: string; current_balance: number; is_restricted: boolean }[]
  recentPayments:     { amount: number; payment_date: string; members: { full_name: string } | null }[]
  recentExpenses:     { amount: number; category: string; expense_date: string }[]
  recentAnnouncements:{ title: string; type: string; created_at: string }[]
  welfareCounts:      Record<string, number>
  masjid:             { name?: string; profile_complete?: boolean; logo_url?: string | null }
  subPlan?:           string
  subDaysLeft?:       number | null
  monthLabel:         string
  dateLabel:          string
  collectionsThisMonth: number
  billsUnpaid:        number
  billsOverdue:       number
  pendingLeave:       number
  inKindValue:        number
  leaves:             { name: string; role: string; type: string; start: string; end: string; days: number; status: string }[]
}

const ROLE_LABELS: Record<string, string> = {
  head_moulavi: 'Head Moulavi', assistant_moulavi: 'Asst. Moulavi', muazzin: 'Muazzin',
  madarsa_teacher: 'Madarsa Teacher', cleaner: 'Cleaner', security: 'Security',
  office_helper: 'Office Helper', ramadan_temp: 'Ramadan Temp', guest_speaker: 'Guest Speaker',
}
const LEAVE_LABELS: Record<string, string> = {
  annual: 'Annual', sick: 'Sick', emergency: 'Emergency', haj: 'Haj/Umrah', unpaid: 'Unpaid', other: 'Other',
}

const ROLE_LABELS_TA: Record<string, string> = {
  head_moulavi: 'தலைமை மௌலவி', assistant_moulavi: 'உதவி மௌலவி', muazzin: 'முஅத்தின்',
  madarsa_teacher: 'மதரஸா ஆசிரியர்', cleaner: 'தூய்மையாளர்', security: 'பாதுகாவலர்',
  office_helper: 'அலுவலக உதவியாளர்', ramadan_temp: 'ரமழான் தற்காலிகம்', guest_speaker: 'விருந்தினர் பேச்சாளர்',
}
const LEAVE_LABELS_TA: Record<string, string> = {
  annual: 'வருடாந்திரம்', sick: 'மருத்துவம்', emergency: 'அவசரம்', haj: 'ஹஜ்/உம்ரா', unpaid: 'சம்பளமற்றது', other: 'மற்றவை',
}
const WELFARE_TA_KEYS: Record<string, 'welfare_sister' | 'welfare_yateem_f' | 'welfare_yateem_o' | 'welfare_special'> = {
  sister_under_care: 'welfare_sister',
  yateem_father: 'welfare_yateem_f',
  yateem_both: 'welfare_yateem_o',
  differently_abled: 'welfare_special',
}

// ── Minimal line icons (currentColor) ─────────────────────────────────────
const ICONS: Record<string, React.ReactNode> = {
  members:    <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></>,
  fund:       <><rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/></>,
  slips:      <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></>,
  welfare:    <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8z"/>,
  collect:    <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></>,
  bill:       <><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z"/><line x1="8" y1="8" x2="16" y2="8"/><line x1="8" y1="12" x2="16" y2="12"/></>,
  leave:      <><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6"/></>,
  gift:       <><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></>,
}
function Icon({ name, size = 19 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {ICONS[name]}
    </svg>
  )
}

export function DashboardClient({
  totalMembers, totalFundBalance, pendingSlips, totalWelfare,
  feeRows, funds, recentPayments, recentExpenses, recentAnnouncements,
  welfareCounts, masjid, subPlan, subDaysLeft, monthLabel, dateLabel,
  collectionsThisMonth, billsUnpaid, billsOverdue, pendingLeave, inKindValue, leaves,
}: Props) {
  const t = useT()
  const { lang, isTamil, isSinhala } = useLanguage()

  const [enMonthName = '', yearStr] = monthLabel.split(' ')
  const displayMonthName  = isTamil ? (TA_MONTHS[enMonthName] ?? enMonthName) : isSinhala ? (SI_MONTHS[enMonthName] ?? enMonthName) : enMonthName
  const displayMonthLabel = yearStr ? `${displayMonthName} ${yearStr}` : displayMonthName
  const displayDateLabel  = lang !== 'en'
    ? new Intl.DateTimeFormat(isTamil ? 'ta-LK' : 'si-LK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())
    : dateLabel

  const totalDue      = feeRows.reduce((s, r) => s + r.amount_due, 0)
  const totalPaid     = feeRows.reduce((s, r) => s + r.amount_paid, 0)
  const unpaidCount   = feeRows.filter(r => ['unpaid', 'overdue'].includes(r.status)).length
  const overdueCount  = feeRows.filter(r => r.status === 'overdue').length
  const collectionPct = totalDue > 0 ? Math.round((totalPaid / totalDue) * 100) : 0

  return (
    <div>
      {/* ── Hero ─────────────────────────────────────────── */}
      <div className="dash-hero">
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            {masjid.logo_url && (
              <img src={masjid.logo_url} alt="" style={{ width: 84, height: 84, objectFit: 'contain', borderRadius: '50%', background: '#fff', flexShrink: 0, boxShadow: '0 3px 12px rgba(0,0,0,0.18)' }} />
            )}
            <div>
              <div className="dash-eyebrow" style={{ opacity: 0.85 }}>السلام عليكم · {displayDateLabel}</div>
              <h1 className="ta-name" style={{ fontSize: 'clamp(24px, 4.5vw, 34px)', fontWeight: 700, letterSpacing: '-0.3px', marginTop: 8, lineHeight: 1.2, textShadow: '0 1px 12px rgba(0,0,0,0.15)' }}>
                {masjid.name || 'Your Masjid'}
              </h1>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <HeroPill label={t('dash_hero_members')} value={String(totalMembers)} />
            <HeroPill label={`${t('dash_hero_collected')} · ${displayMonthName}`} value={formatLKR(collectionsThisMonth)} />
            <HeroPill label={t('dash_hero_total_balance')} value={formatLKR(totalFundBalance)} />
          </div>
        </div>
      </div>

      {/* Alerts */}
      {subDaysLeft !== null && subDaysLeft !== undefined && subDaysLeft <= 14 && (
        <AlertBar danger={subDaysLeft < 0}
          title={subDaysLeft < 0 ? 'Subscription expired' : `Subscription expiring in ${subDaysLeft} day${subDaysLeft === 1 ? '' : 's'}`}
          body={subDaysLeft < 0 ? 'Some features may be restricted. Contact MasjidHub support to renew.' : `Your ${(subPlan ?? 'plan').toUpperCase()} plan expires soon.`}
          cta="Contact Support" href="mailto:support@masjidhub.lk" />
      )}
      {masjid.profile_complete === false && (
        <AlertBar danger={false} title={t('dash_profile_incomplete')}
          body={t('dash_profile_incomplete_body')} cta={t('dash_continue_setup')} href="/setup" />
      )}

      {/* ── KPI grid ─────────────────────────────────────── */}
      <div className="dash-grid" style={{ marginBottom: 16 }}>
        <Kpi icon="members" tint="#1A7A4A" label={t('dash_active_members')} value={totalMembers} sub={t('dash_registered_active')} href="/members" />
        <Kpi icon="fund" tint="#0F5E6B" label={t('dash_fund_balance')} value={formatLKR(totalFundBalance)} sub={`${funds.length} ${t('dash_funds_count')}`} href="/funds" />
        <Kpi icon="slips" tint="#D97706" label={t('dash_pending_slips')} value={pendingSlips} sub={t('dash_pending_review')} href="/slips" alert={pendingSlips > 0} />
        <Kpi icon="welfare" tint="#7C3AED" label={t('dash_welfare_members')} value={totalWelfare} sub={t('dash_need_attention')} href="/members?welfare=sister_under_care" />
      </div>
      <div className="dash-grid" style={{ marginBottom: 22 }}>
        <Kpi icon="collect" tint="#1A7A4A" label={t('dash_collections_month')} value={formatLKR(collectionsThisMonth)} sub={displayMonthLabel} href="/collections" />
        <Kpi icon="bill" tint={billsOverdue > 0 ? '#DC2626' : '#64748B'} label={t('dash_unpaid_bills')} value={formatLKR(billsUnpaid)} sub={billsOverdue > 0 ? `${billsOverdue} ${t('dash_overdue_suffix')}` : t('dash_all_on_time')} href="/bills" alert={billsOverdue > 0} />
        <Kpi icon="leave" tint={leaves.length > 0 ? '#D97706' : '#64748B'} label={t('dash_staff_on_leave')} value={leaves.length} sub={t('dash_now_upcoming')} href="/staff/leave" />
        <Kpi icon="gift" tint="#C9A84C" label={t('dash_in_kind_assets')} value={formatLKR(inKindValue)} sub={t('dash_estimated_value')} href="/donations/in-kind" />
      </div>

      {/* ── Fee collection ───────────────────────────────── */}
      <div className="dash-card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16, flexWrap: 'wrap', gap: 6 }}>
          <div>
            <div className="dash-cardlabel">{t('dash_fee_collection')}</div>
            <div style={{ fontSize: 18, fontWeight: 800, marginTop: 4 }}>{displayMonthLabel}</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>{feeRows.length} {t('dash_members_count')} · {collectionPct}% {t('dash_collected').toLowerCase()}</div>
          </div>
          <Link href="/members/unpaid" style={linkStyle}>{t('mem_unpaid')} →</Link>
        </div>
        <div style={{ background: '#eef0ee', borderRadius: 999, height: 12, marginBottom: 18, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${collectionPct}%`, borderRadius: 999,
            background: collectionPct >= 80 ? 'linear-gradient(90deg,#1A7A4A,#22C55E)' : collectionPct >= 50 ? 'linear-gradient(90deg,#D97706,#F59E0B)' : 'linear-gradient(90deg,#DC2626,#F87171)',
            transition: 'width .4s ease' }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 14 }}>
          <CollectStat label={t('dash_target')} value={formatLKR(totalDue)} color="var(--color-text-primary)" />
          <CollectStat label={t('dash_collected')} value={formatLKR(totalPaid)} color="#16a34a" />
          <CollectStat label={t('dash_unpaid')} value={unpaidCount} sub={t('dash_members_count')} color="#d97706" />
          <CollectStat label={t('dash_overdue')} value={overdueCount} sub={t('dash_members_count')} color="#dc2626" alert={overdueCount > 0} alertLabel={t('dash_action_needed')} />
        </div>
      </div>

      {/* ── Staff leave ──────────────────────────────────── */}
      <div className="dash-card" style={{ marginBottom: 20 }}>
        <PanelHead label={t('dash_eyebrow_team')} title={t('nav_leave')} href="/staff/leave" linkLabel={`${t('btn_manage')} →`} />
        {leaves.length === 0 ? <Empty text={t('dash_no_staff_leave')} /> : (
          <div className="table-wrap" style={{ marginTop: 4 }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr>{[t('tbl_staff'), t('tbl_role'), t('tbl_type'), t('tbl_from'), t('tbl_to'), t('tbl_days')].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px', fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.4px', whiteSpace: 'nowrap', borderBottom: '1px solid #eef0ee' }}>{h}</th>
                ))}</tr>
              </thead>
              <tbody>
                {leaves.map((l, i) => (
                  <tr key={i}>
                    <td style={{ padding: '9px 12px', fontWeight: 600, whiteSpace: 'nowrap', borderBottom: '1px solid #f5f5f2' }}>{l.name}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--color-text-secondary)', whiteSpace: 'nowrap', borderBottom: '1px solid #f5f5f2' }}>{(isTamil ? ROLE_LABELS_TA[l.role] : ROLE_LABELS[l.role]) ?? l.role}</td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', borderBottom: '1px solid #f5f5f2' }}>{(isTamil ? LEAVE_LABELS_TA[l.type] : LEAVE_LABELS[l.type]) ?? l.type}</td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', borderBottom: '1px solid #f5f5f2' }}>{formatDate(l.start)}</td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', borderBottom: '1px solid #f5f5f2' }}>{formatDate(l.end)}</td>
                    <td style={{ padding: '9px 12px', fontWeight: 700, borderBottom: '1px solid #f5f5f2' }}>{l.days}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Middle row ───────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 20 }}>
        <div className="dash-card">
          <PanelHead label={t('dash_eyebrow_treasury')} title={t('dash_fund_balances')} href="/funds" linkLabel={`${t('btn_manage')} →`} />
          {funds.slice(0, 6).map(f => (
            <div key={f.name} className="dash-row" style={{ fontSize: 13 }}>
              <span style={{ color: 'var(--color-text-secondary)' }}>{f.name}
                {f.is_restricted && <span style={{ marginLeft: 5, fontSize: 9, background: '#fef3c7', color: '#92400e', padding: '1px 5px', borderRadius: 999, fontWeight: 700 }}>R</span>}
              </span>
              <span style={{ fontWeight: 700, color: f.current_balance >= 0 ? '#16a34a' : 'var(--color-danger)' }}>{formatLKR(f.current_balance)}</span>
            </div>
          ))}
          {!funds.length && <Empty text={t('gen_no_data')} />}
        </div>

        <div className="dash-card">
          <PanelHead label={t('dash_eyebrow_care')} title={t('dash_welfare_members_panel')} href="/members" linkLabel={`${t('btn_view_all')} →`} />
          {WELFARE_CATEGORIES.map(cat => {
            const count = welfareCounts[cat.value] ?? 0
            if (!count) return null
            return (
              <Link key={cat.value} href={`/members?welfare=${cat.value}`} style={{ textDecoration: 'none' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 12px', borderRadius: 10, marginBottom: 6, background: cat.badge.bg }}>
                  <span style={{ fontSize: 13, fontWeight: 600, color: cat.badge.text }}>{cat.icon} {isTamil && WELFARE_TA_KEYS[cat.value] ? t(WELFARE_TA_KEYS[cat.value]!) : cat.label}</span>
                  <span style={{ fontWeight: 800, fontSize: 16, color: cat.badge.text }}>{count}</span>
                </div>
              </Link>
            )
          })}
          {totalWelfare === 0 && <Empty text={t('gen_no_data')} />}
        </div>

        <div className="dash-card">
          <PanelHead label={t('dash_eyebrow_shortcuts')} title={t('dash_quick_actions')} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            {[
              { label: t('mem_add_member'), href: '/members/add', bg: '#1a7a4a' },
              { label: t('nav_payments'), href: '/payments/collect', bg: '#1e6b8a' },
              { label: t('nav_slips'), href: '/slips', bg: '#d97706' },
              { label: t('nav_expenses'), href: '/expenses/add', bg: '#dc2626' },
              { label: t('mem_collector_sheet'), href: '/members/collector-sheet', bg: '#1e6b8a' },
              { label: t('nav_announcements'), href: '/announcements/add', bg: '#1a7a4a' },
              { label: t('nav_letters'), href: '/letters', bg: '#7c3aed' },
              { label: t('nav_reports'), href: '/reports', bg: '#374151' },
            ].map(a => (
              <Link key={a.href} href={a.href} style={{ background: a.bg, color: 'white', padding: '10px', borderRadius: 10, textDecoration: 'none', fontSize: 12, fontWeight: 700, textAlign: 'center', display: 'block' }}>{a.label}</Link>
            ))}
          </div>
        </div>
      </div>

      {/* ── Bottom row ───────────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div className="dash-card">
          <PanelHead label={t('dash_eyebrow_income')} title={t('dash_recent_payments')} href="/payments" linkLabel={`${t('btn_view_all')} →`} />
          {recentPayments.map((p, i) => (
            <div key={i} className="dash-row">
              <div><div style={{ fontSize: 13, fontWeight: 600 }}>{p.members?.full_name ?? '—'}</div>
                <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{formatDate(p.payment_date)}</div></div>
              <div style={{ fontWeight: 700, color: '#16a34a', fontSize: 14 }}>{formatLKR(p.amount)}</div>
            </div>
          ))}
          {!recentPayments.length && <Empty text={t('gen_no_data')} />}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="dash-card">
            <PanelHead label={t('dash_eyebrow_updates')} title={t('dash_announcements')} href="/announcements" linkLabel={`${t('btn_view_all')} →`} />
            {recentAnnouncements.map((a, i) => (
              <div key={i} className="dash-row" style={{ alignItems: 'flex-start', gap: 10 }}>
                <span style={{ fontSize: 11, fontWeight: 700, background: a.type === 'urgent' ? '#fee2e2' : '#e0f2fe', color: a.type === 'urgent' ? '#dc2626' : '#0369a1', padding: '2px 8px', borderRadius: 999, whiteSpace: 'nowrap', marginTop: 1 }}>{a.type}</span>
                <div style={{ flex: 1 }}><div style={{ fontSize: 13, fontWeight: 500 }}>{a.title}</div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{formatDate(a.created_at)}</div></div>
              </div>
            ))}
            {!recentAnnouncements.length && <Empty text={t('gen_no_data')} />}
          </div>
          <div className="dash-card">
            <PanelHead label={t('dash_eyebrow_outflow')} title={t('dash_recent_expenses')} href="/expenses" linkLabel={`${t('btn_view_all')} →`} />
            {recentExpenses.map((e, i) => (
              <div key={i} className="dash-row" style={{ fontSize: 13 }}>
                <div><div style={{ fontWeight: 500, textTransform: 'capitalize' }}>{e.category.replace(/_/g, ' ')}</div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{formatDate(e.expense_date)}</div></div>
                <span style={{ fontWeight: 700, color: '#dc2626' }}>{formatLKR(e.amount)}</span>
              </div>
            ))}
            {!recentExpenses.length && <Empty text={t('gen_no_data')} />}
          </div>
        </div>
      </div>
    </div>
  )
}

function HeroPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="dash-pill">
      <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.5px', textTransform: 'uppercase', opacity: 0.8 }}>{label}</div>
      <div style={{ fontSize: 18, fontWeight: 800, marginTop: 2, letterSpacing: '-0.3px' }}>{value}</div>
    </div>
  )
}

function Kpi({ icon, tint, label, value, sub, href, alert }: {
  icon: string; tint: string; label: string; value: string | number; sub: string; href: string; alert?: boolean
}) {
  return (
    <Link href={href} className="dash-kpi">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div className="dash-ic" style={{ background: tint + '15', color: tint }}><Icon name={icon} /></div>
        {alert && <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#ef4444', marginTop: 6 }} />}
      </div>
      <div style={{ fontSize: 25, fontWeight: 800, letterSpacing: '-0.5px', marginTop: 14, lineHeight: 1.1 }}>{value}</div>
      <div style={{ fontSize: 13, fontWeight: 600, marginTop: 3 }}>{label}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 1 }}>{sub}</div>
    </Link>
  )
}

function CollectStat({ label, value, color, sub, alert, alertLabel = 'ACTION NEEDED' }: { label: string; value: string | number; color: string; sub?: string; alert?: boolean; alertLabel?: string }) {
  return (
    <div style={{ textAlign: 'center', padding: '4px 0' }}>
      <div style={{ fontSize: 20, fontWeight: 800, color, letterSpacing: '-0.3px' }}>{value}{sub && <span style={{ fontSize: 12, fontWeight: 600, marginLeft: 3 }}>{sub}</span>}</div>
      <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', fontWeight: 600, marginTop: 3, textTransform: 'uppercase', letterSpacing: '.4px' }}>{label}</div>
      {alert && <div style={{ fontSize: 10, color: '#dc2626', fontWeight: 700, marginTop: 2 }}>{alertLabel}</div>}
    </div>
  )
}

function PanelHead({ label, title, href, linkLabel }: { label: string; title: string; href?: string; linkLabel?: string }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
      <div>
        <div className="dash-cardlabel">{label}</div>
        <div style={{ fontWeight: 800, fontSize: 15, marginTop: 3 }}>{title}</div>
      </div>
      {href && linkLabel && <Link href={href} style={linkStyle}>{linkLabel}</Link>}
    </div>
  )
}

function AlertBar({ danger, title, body, cta, href }: { danger: boolean; title: string; body: string; cta: string; href: string }) {
  const c = danger ? { bg: '#fef2f2', bd: '#fecaca', tx: '#b91c1c', btn: '#dc2626' } : { bg: '#fffbeb', bd: '#fde68a', tx: '#92400e', btn: '#d97706' }
  return (
    <div style={{ background: c.bg, border: `1px solid ${c.bd}`, borderRadius: 14, padding: '14px 18px', marginBottom: 18, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <div>
        <div style={{ fontWeight: 700, color: c.tx, fontSize: 14 }}>{title}</div>
        <div style={{ fontSize: 13, color: c.tx, marginTop: 2, opacity: 0.9 }}>{body}</div>
      </div>
      <Link href={href} style={{ background: c.btn, color: 'white', padding: '9px 16px', borderRadius: 9, textDecoration: 'none', fontSize: 13, fontWeight: 700, flexShrink: 0 }}>{cta} →</Link>
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <p style={{ fontSize: 13, color: 'var(--color-text-secondary)', margin: '4px 0 0' }}>{text}</p>
}

const linkStyle: React.CSSProperties = { fontSize: 13, color: 'var(--color-primary-green)', fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }
