/**
 * send-fee-reminders — Supabase Edge Function
 *
 * Runs on a cron schedule (daily at 08:00 Sri Lanka time).
 * Sends monthly fee reminder emails to all unpaid members
 * for masjids that have email reminders enabled and whose
 * configured reminder_email_day matches today's date.
 *
 * Invoke manually:  POST /functions/v1/send-fee-reminders
 * Scheduled via:    supabase/config.toml  [functions.send-fee-reminders] schedule = "0 2 * * *"
 *                   (02:00 UTC = 07:30 SL, runs every day, function checks the day itself)
 */

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const SUPABASE_URL            = Deno.env.get('SUPABASE_URL')!
const SUPABASE_SERVICE_KEY    = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const RESEND_API_KEY_GLOBAL   = Deno.env.get('RESEND_API_KEY') ?? ''   // fallback global key

const MONTH_NAMES = ['January','February','March','April','May','June',
                     'July','August','September','October','November','December']

Deno.serve(async (req) => {
  // Allow manual POST trigger with optional { force: true, masjid_id?: string }
  let forceRun = false
  let targetMasjidId: string | null = null
  if (req.method === 'POST') {
    try {
      const body = await req.json()
      forceRun = body?.force === true
      if (typeof body?.masjid_id === 'string' && body.masjid_id.trim()) {
        targetMasjidId = body.masjid_id.trim()
      }
    } catch {}
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  })

  const now   = new Date()
  const today = now.getDate()
  const year  = now.getFullYear()
  const month = now.getMonth() + 1

  // Fetch masjids with email reminders enabled (scoped to targetMasjidId if provided)
  let masjidQuery = supabase
    .from('masjids')
    .select('id, name, email, reminder_email_enabled, reminder_email_day, reminder_email_from_name, resend_api_key_enc')
    .eq('reminder_email_enabled', true)

  if (targetMasjidId) {
    masjidQuery = masjidQuery.eq('id', targetMasjidId)
  }

  const { data: masjids, error: masjidErr } = await masjidQuery

  if (masjidErr) {
    return new Response(JSON.stringify({ error: masjidErr.message }), { status: 500 })
  }

  const results: { masjid: string; sent: number; skipped: number; failed: number }[] = []

  for (const masjid of masjids ?? []) {
    // Check if today is the configured send day (skip if not, unless forced)
    if (!forceRun && masjid.reminder_email_day !== today) continue

    const apiKey = masjid.resend_api_key_enc ?? RESEND_API_KEY_GLOBAL
    if (!apiKey) {
      results.push({ masjid: masjid.name, sent: 0, skipped: 0, failed: 1 })
      continue
    }

    // Get all unpaid/overdue members with email for this masjid this month
    const { data: unpaid } = await supabase
      .from('member_monthly_fees')
      .select(`
        id, year, month, amount_due, amount_paid, status,
        members!inner(id, full_name, email, member_code, status)
      `)
      .eq('masjid_id', masjid.id)
      .eq('year', year)
      .eq('month', month)
      .in('status', ['unpaid', 'overdue'])
      .neq('members.status', 'inactive')

    if (!unpaid?.length) {
      results.push({ masjid: masjid.name, sent: 0, skipped: 0, failed: 0 })
      continue
    }

    // Group by member (a member could theoretically have multiple months)
    const byMember = new Map<string, { member: any; fees: typeof unpaid }>()
    for (const row of unpaid) {
      const m = row.members as any
      if (!m?.email) continue   // skip members without email
      if (!byMember.has(m.id)) byMember.set(m.id, { member: m, fees: [] })
      byMember.get(m.id)!.fees.push(row)
    }

    let sent = 0, skipped = 0, failed = 0

    for (const { member, fees } of byMember.values()) {
      // Check if already reminded this month
      const { data: alreadySent } = await supabase
        .from('email_reminder_logs')
        .select('id')
        .eq('masjid_id', masjid.id)
        .eq('member_id', member.id)
        .eq('year', year)
        .eq('month', month)
        .limit(1)
        .maybeSingle()

      if (alreadySent) { skipped++; continue }

      const totalDue     = fees.reduce((s: number, f: any) => s + f.amount_due - f.amount_paid, 0)
      const monthLabel   = MONTH_NAMES[month - 1]
      const fromName     = masjid.reminder_email_from_name ?? masjid.name
      const fromEmail    = `reminders@masjidhub.lk`

      const html = buildEmailHtml({
        memberName:  member.full_name,
        memberCode:  member.member_code,
        masjidName:  masjid.name,
        monthLabel,
        year,
        totalDue,
        masjidEmail: masjid.email ?? '',
      })

      // Send via Resend API
      const sendResp = await fetch('https://api.resend.com/emails', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          from:    `${fromName} <${fromEmail}>`,
          to:      [member.email],
          subject: `Fee Reminder — ${monthLabel} ${year} | ${masjid.name}`,
          html,
        }),
      })

      const logStatus = sendResp.ok ? 'sent' : 'failed'
      const logError  = sendResp.ok ? null : await sendResp.text()

      // Log the attempt
      await supabase.from('email_reminder_logs').insert({
        masjid_id: masjid.id,
        member_id: member.id,
        fee_ids:   fees.map((f: any) => f.id),
        email:     member.email,
        status:    logStatus,
        error:     logError,
        year,
        month,
      })

      // Update fee rows
      if (sendResp.ok) {
        await supabase.from('member_monthly_fees')
          .update({
            email_reminded_at:  new Date().toISOString(),
            email_remind_count: supabase.rpc('increment', { row_id: fees[0].id }),  // simplified
          })
          .in('id', fees.map((f: any) => f.id))
        sent++
      } else {
        failed++
      }
    }

    results.push({ masjid: masjid.name, sent, skipped, failed })
  }

  return new Response(JSON.stringify({ ok: true, date: now.toISOString(), results }), {
    headers: { 'Content-Type': 'application/json' },
  })
})

function buildEmailHtml(data: {
  memberName: string; memberCode: string; masjidName: string
  monthLabel: string; year: number; totalDue: number; masjidEmail: string
}): string {
  const { memberName, memberCode, masjidName, monthLabel, year, totalDue, masjidEmail } = data
  const amount = `LKR ${totalDue.toLocaleString('en-LK')}`

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f5f0;font-family:Georgia,serif;">
  <div style="max-width:560px;margin:32px auto;background:white;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">

    <!-- Header -->
    <div style="background:#1e6b8a;padding:28px 32px;text-align:center;">
      <div style="font-size:22px;font-weight:800;color:white;">${masjidName}</div>
      <div style="font-size:13px;color:rgba(255,255,255,0.7);margin-top:4px;">Monthly Fee Reminder</div>
    </div>

    <!-- Body -->
    <div style="padding:32px;">
      <p style="font-size:15px;color:#374151;margin:0 0 20px;">
        Assalamu Alaikum <strong>${memberName}</strong>,
      </p>
      <p style="font-size:14px;color:#6b7280;margin:0 0 24px;line-height:1.6;">
        This is a gentle reminder that your masjid membership fee for
        <strong>${monthLabel} ${year}</strong> is outstanding.
      </p>

      <!-- Amount box -->
      <div style="background:#f0fdf4;border:2px solid #bbf7d0;border-radius:12px;padding:20px 24px;text-align:center;margin-bottom:24px;">
        <div style="font-size:12px;color:#6b7280;font-weight:700;letter-spacing:0.5px;text-transform:uppercase;margin-bottom:6px;">
          Outstanding Amount
        </div>
        <div style="font-size:32px;font-weight:800;color:#15803d;">${amount}</div>
        <div style="font-size:12px;color:#9ca3af;margin-top:4px;">Member Code: ${memberCode}</div>
      </div>

      <p style="font-size:14px;color:#6b7280;line-height:1.6;margin:0 0 24px;">
        Please contact your area collector or visit the masjid office to settle your fee at your earliest convenience.
        Jazakallahu Khayran for your continued support of ${masjidName}.
      </p>

      <!-- Divider -->
      <div style="border-top:1px dashed #e5e7eb;margin:24px 0;"></div>

      <p style="font-size:12px;color:#9ca3af;margin:0;text-align:center;line-height:1.6;">
        If you believe you have already paid, please disregard this message.<br>
        Questions? Reply to this email or contact us at
        <a href="mailto:${masjidEmail}" style="color:#1e6b8a;">${masjidEmail}</a>
      </p>
    </div>

    <!-- Footer -->
    <div style="background:#f9fafb;padding:16px 32px;text-align:center;border-top:1px solid #e5e7eb;">
      <div style="font-size:11px;color:#9ca3af;">
        Sent by MasjidHub LK · Fee management system for Sri Lankan masjids
      </div>
    </div>
  </div>
</body>
</html>`
}
