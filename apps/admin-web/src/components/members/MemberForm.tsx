'use client'

import { useTransition } from 'react'
import { SRI_LANKA_DISTRICTS } from '@masjidhub/config'
export { WELFARE_CATEGORIES, type WelfareCategory } from './welfare-categories'
import { WELFARE_CATEGORIES } from './welfare-categories'

interface Area { id: string; name: string }

interface MemberFormProps {
  action: (formData: FormData) => Promise<void>
  masjids:  { id: string; name: string; default_monthly_fee: number }[]
  families: { id: string; family_name: string; area: string }[]
  areas:    Area[]
  defaultValues?: Record<string, unknown>
  nextCode?: string
}

export function MemberForm({ action, masjids, families, areas, defaultValues: dv, nextCode }: MemberFormProps) {
  const [pending, startTransition] = useTransition()

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    startTransition(() => action(fd))
  }

  return (
    <form onSubmit={handleSubmit} style={{ maxWidth: 720 }}>

      <Section title="Masjid & Identity">
        <div style={grid2}>
          <Field label="Masjid" name="masjid_id">
            <input type="hidden" name="masjid_id" value={(dv?.masjid_id as string) ?? masjids[0]?.id ?? ''} />
            <div style={{ ...inp, background: '#f7f7f3', color: 'var(--color-text-secondary)', fontWeight: 600 }}>
              {masjids.find(m => m.id === ((dv?.masjid_id as string) ?? masjids[0]?.id))?.name ?? masjids[0]?.name ?? '—'}
            </div>
          </Field>
          <Field label="Member Code *" name="member_code" required>
            <input name="member_code" required style={inp} defaultValue={(dv?.member_code as string) || nextCode || ''} placeholder="e.g. M-0001" />
          </Field>
          <Field label="Full Name *" name="full_name" required>
            <input name="full_name" required style={inp} defaultValue={dv?.full_name as string ?? ''} />
          </Field>
          <Field label="Gender" name="gender">
            <select name="gender" style={inp} defaultValue={dv?.gender as string ?? ''}>
              <option value="">—</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </Field>
          <Field label="NIC" name="nic">
            <input name="nic" style={inp} defaultValue={dv?.nic as string ?? ''} />
          </Field>
          <Field label="Occupation" name="occupation">
            <input name="occupation" style={inp} defaultValue={dv?.occupation as string ?? ''} />
          </Field>
        </div>
      </Section>

      {/* ── Location — the key section ── */}
      <Section title="Location">
        <div style={{ marginBottom: 12, padding: 10, background: '#f0fdf4', borderRadius: 8, fontSize: 12, color: '#166534' }}>
          📍 This helps the masjid board identify and group members by where they live.
        </div>
        <div style={grid2}>
          {/* Area dropdown — masjid's own defined areas */}
          <Field label="Area *" name="area_id" required>
            {areas.length > 0 ? (
              <select name="area_id" required style={inp} defaultValue={dv?.area_id as string ?? ''}>
                <option value="">Select area…</option>
                {areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            ) : (
              <div>
                <select name="area_id" style={inp} disabled>
                  <option>No areas set up yet</option>
                </select>
                <p style={{ fontSize: 11, color: '#d97706', marginTop: 4 }}>
                  Go to <a href="/settings/areas" style={{ color: '#d97706' }}>Settings → Areas</a> to add your areas first.
                </p>
              </div>
            )}
          </Field>

          {/* House / Unit number */}
          <Field label="House / Unit / Flat No." name="house_no">
            <input name="house_no" style={inp}
              defaultValue={dv?.house_no as string ?? ''}
              placeholder="e.g. 12 / Unit 3B / Flat 201" />
          </Field>

          {/* Building — for apartments */}
          <Field label="Building / Apartment Name" name="building_name">
            <input name="building_name" style={inp}
              defaultValue={dv?.building_name as string ?? ''}
              placeholder="e.g. Sunrise Towers (leave blank if house)" />
          </Field>

          {/* Floor — for apartments */}
          <Field label="Floor" name="floor_no">
            <input name="floor_no" style={inp}
              defaultValue={dv?.floor_no as string ?? ''}
              placeholder="e.g. 2nd Floor / Ground Floor" />
          </Field>

          {/* Full street address */}
          <Field label="Street Address" name="address" style={{ gridColumn: '1 / -1' }}>
            <input name="address" style={inp}
              defaultValue={dv?.address as string ?? ''}
              placeholder="Full street address (auto-fills on letter/receipt)" />
          </Field>

          {/* Landmark */}
          <Field label="Landmark / Directions" name="landmark">
            <input name="landmark" style={inp}
              defaultValue={dv?.landmark as string ?? ''}
              placeholder="e.g. Near the blue gate / Opposite mosque" />
          </Field>

          <Field label="District" name="district">
            <select name="district" style={inp} defaultValue={dv?.district as string ?? ''}>
              <option value="">—</option>
              {SRI_LANKA_DISTRICTS.map(d => <option key={d} value={d}>{d}</option>)}
            </select>
          </Field>
        </div>
      </Section>

      <Section title="Contact">
        <div style={grid2}>
          <Field label="Phone" name="phone">
            <input name="phone" type="tel" style={inp} defaultValue={dv?.phone as string ?? ''} placeholder="+94 77 xxx xxxx" />
          </Field>
          <Field label="WhatsApp" name="whatsapp">
            <input name="whatsapp" type="tel" style={inp} defaultValue={dv?.whatsapp as string ?? ''} />
          </Field>
          <Field label="Email" name="email">
            <input name="email" type="email" style={inp} defaultValue={dv?.email as string ?? ''} />
          </Field>
        </div>
      </Section>

      <Section title="Family">
        <div style={grid2}>
          <Field label="Family" name="family_id">
            <select name="family_id" style={inp} defaultValue={dv?.family_id as string ?? ''}>
              <option value="">None / Individual</option>
              {families.map(f => <option key={f.id} value={f.id}>{f.family_name} — {f.area}</option>)}
            </select>
          </Field>
          <Field label="Family Members Count" name="family_members_count">
            <input name="family_members_count" type="number" min={1} style={inp} defaultValue={dv?.family_members_count as number ?? ''} />
          </Field>
        </div>
      </Section>

      <Section title="Fee & Status">
        <div style={grid2}>
          <Field label="Monthly Fee (LKR) *" name="monthly_fee_amount" required>
            <input name="monthly_fee_amount" type="number" min={0} step="any" required style={inp} defaultValue={dv?.monthly_fee_amount as number ?? 500} />
          </Field>
          <Field label="Fee Category *" name="fee_category" required>
            <select name="fee_category" required style={inp} defaultValue={dv?.fee_category as string ?? 'standard'}>
              <option value="standard">Standard</option>
              <option value="reduced">Reduced</option>
              <option value="exempted">Exempted</option>
              <option value="sponsored">Sponsored</option>
            </select>
          </Field>
          <Field label="Status *" name="status" required>
            <select name="status" required style={inp} defaultValue={dv?.status as string ?? 'active'}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="moved">Moved</option>
              <option value="deceased">Deceased</option>
              <option value="exempted">Exempted</option>
            </select>
          </Field>
          <Field label="Registered Date *" name="registered_date" required>
            <input name="registered_date" type="date" required style={inp}
              defaultValue={dv?.registered_date as string ?? new Date().toISOString().split('T')[0]} />
          </Field>
        </div>
      </Section>

      <Section title="Welfare & Support Categories">
        <p style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 14, marginTop: 0 }}>
          Select all that apply. These help the masjid board identify members who may need priority assistance, home visits, or welfare support.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          {WELFARE_CATEGORIES.map(cat => {
            const checked = ((dv?.welfare_categories ?? []) as string[]).includes(cat.value)
            return (
              <label key={cat.value} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', background: '#f9fafb', borderRadius: 10, padding: '12px 14px', border: '1px solid var(--color-neutral-light)' }}>
                <input type="checkbox" name="welfare_categories" value={cat.value} defaultChecked={checked}
                  style={{ marginTop: 2, accentColor: 'var(--color-primary-green)', width: 16, height: 16, flexShrink: 0 }} />
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13, color: cat.color }}>{cat.icon} {cat.label}</div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 2 }}>{cat.description}</div>
                </div>
              </label>
            )
          })}
        </div>
      </Section>

      <Section title="Notes">
        <textarea name="notes" style={{ ...inp, height: 80, resize: 'vertical' }}
          defaultValue={dv?.notes as string ?? ''}
          placeholder="Optional notes about this member" />
      </Section>

      <div style={{ display: 'flex', gap: 12, marginTop: 8 }}>
        <button type="submit" disabled={pending} style={submitBtn}>
          {pending ? 'Saving…' : 'Save Member'}
        </button>
        <a href="/members" style={cancelBtn}>Cancel</a>
      </div>
    </form>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div style={{ background: 'white', borderRadius: 12, padding: 20, marginBottom: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.06)' }}>
      <div style={{ fontWeight: 600, marginBottom: 16, fontSize: 14, color: 'var(--color-deep-teal)' }}>{title}</div>
      {children}
    </div>
  )
}
function Field({ label, name, required, children, style }: {
  label: string; name: string; required?: boolean; children: React.ReactNode; style?: React.CSSProperties
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, ...style }}>
      <label htmlFor={name} style={{ fontSize: 13, fontWeight: 500, color: 'var(--color-text-secondary)' }}>
        {label}{required && <span style={{ color: 'var(--color-danger)' }}> *</span>}
      </label>
      {children}
    </div>
  )
}

const grid2: React.CSSProperties    = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }
const inp: React.CSSProperties      = { border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '9px 12px', fontSize: 14, width: '100%', background: 'white', outline: 'none' }
const submitBtn: React.CSSProperties = { background: 'var(--color-primary-green)', color: 'white', border: 'none', borderRadius: 8, padding: '12px 28px', fontSize: 15, fontWeight: 600, cursor: 'pointer' }
const cancelBtn: React.CSSProperties = { background: 'white', color: 'var(--color-text-secondary)', border: '1px solid var(--color-neutral-light)', borderRadius: 8, padding: '12px 24px', fontSize: 15, textDecoration: 'none', display: 'inline-block' }
