'use server'

import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { getActiveMasjidId } from '@/lib/active-masjid'
import { importCapturedMembers, type CapturedMember } from '@/lib/ai-capture'

export interface ChatMsg {
  role: 'user' | 'assistant'
  text: string
  image?: { data: string; mime: string }   // base64 (already downscaled client-side)
}

const TOOLS: Anthropic.Tool[] = [
  {
    name: 'add_member',
    description: 'Add ONE member to the masjid. Use when the user describes a single member to add.',
    input_schema: {
      type: 'object',
      properties: {
        full_name: { type: 'string' },
        phone: { type: 'string' },
        area: { type: 'string' },
        monthly_fee: { type: 'number' },
        nic: { type: 'string' },
        address: { type: 'string' },
      },
      required: ['full_name'],
    },
  },
  {
    name: 'import_members',
    description: 'Bulk-add many members at once. Use when the user uploads a photo/spreadsheet of a member register — read every row from the image and pass them here.',
    input_schema: {
      type: 'object',
      properties: {
        members: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              full_name: { type: 'string' }, phone: { type: 'string' }, area: { type: 'string' },
              monthly_fee: { type: 'number' }, nic: { type: 'string' }, address: { type: 'string' },
            },
            required: ['full_name'],
          },
        },
      },
      required: ['members'],
    },
  },
  {
    name: 'get_stats',
    description: 'Get current numbers for the active masjid: total members, unpaid members this month, amount collected this month, total fund balance, pending payment slips.',
    input_schema: { type: 'object', properties: {} },
  },
]

async function getStats() {
  const supabase = await createClient()
  const mid = await getActiveMasjidId()
  const now = new Date()
  const y = now.getFullYear(), m = now.getMonth() + 1
  const monthStart = `${y}-${String(m).padStart(2, '0')}-01`
  const nextMonth = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, '0')}-01`

  const [{ count: members }, { data: fees }, { data: coll }, { data: funds }, { count: slips }] = await Promise.all([
    supabase.from('members').select('*', { count: 'exact', head: true }).eq('masjid_id', mid).eq('status', 'active'),
    supabase.from('member_monthly_fees').select('status').eq('masjid_id', mid).eq('year', y).eq('month', m),
    supabase.from('collections').select('amount').eq('masjid_id', mid).gte('collected_date', monthStart).lt('collected_date', nextMonth),
    supabase.from('funds').select('current_balance').eq('masjid_id', mid).eq('status', 'active'),
    supabase.from('payments').select('*', { count: 'exact', head: true }).eq('masjid_id', mid).eq('status', 'pending'),
  ])
  return {
    total_members: members ?? 0,
    unpaid_this_month: (fees ?? []).filter(f => ['unpaid', 'overdue', 'partially_paid'].includes(f.status)).length,
    collected_this_month: (coll ?? []).reduce((s, c) => s + Number(c.amount), 0),
    total_fund_balance: (funds ?? []).reduce((s, f) => s + Number(f.current_balance), 0),
    pending_slips: slips ?? 0,
  }
}

async function runTool(name: string, input: any): Promise<string> {
  if (name === 'add_member') {
    const res = await importCapturedMembers([input as CapturedMember])
    return res.error ? `Error: ${res.error}` : `Added member ${input.full_name}.`
  }
  if (name === 'import_members') {
    const res = await importCapturedMembers((input.members ?? []) as CapturedMember[])
    return res.error ? `Error: ${res.error}` : `Imported ${res.imported} members.`
  }
  if (name === 'get_stats') return JSON.stringify(await getStats())
  return 'Unknown tool.'
}

export async function chatWithAssistant(history: ChatMsg[]): Promise<{ reply?: string; changed?: boolean; error?: string }> {
  if (!process.env.ANTHROPIC_API_KEY) return { error: 'AI is not configured. Set ANTHROPIC_API_KEY.' }
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not signed in' }
  if (user.email?.toLowerCase() === (process.env.DEMO_USER_EMAIL || 'admin@noor.lk').toLowerCase()) {
    return { error: 'AI Assistant is disabled in Demo Mode.' }
  }

  const mid = await getActiveMasjidId()
  if (!mid) return { error: 'No active masjid selected' }
  const { data: mj } = await supabase.from('masjids').select('name').eq('id', mid).maybeSingle()

  const trimmedHistory = (history ?? []).slice(-20)
  const ALLOWED_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp'])
  const ai = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

  // Only attach the image to the latest message to keep each call small/cheap.
  const lastIdx = trimmedHistory.length - 1
  const messages: Anthropic.MessageParam[] = trimmedHistory.map((m, i) => {
    const validImage = m.image && i === lastIdx && ALLOWED_MIMES.has(m.image.mime) && m.image.data.length <= 7_000_000
    return {
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: validImage
        ? [
            { type: 'image', source: { type: 'base64', media_type: m.image!.mime as any, data: m.image!.data } },
            { type: 'text', text: m.text || 'Please read this image.' },
          ]
        : (m.text || ' '),
    }
  })

  const system = `You are the AI assistant built into the MasjidHub admin panel for "${mj?.name ?? 'this masjid'}" in Sri Lanka.
You help the masjid admin manage their data conversationally. You can:
- add a single member (add_member),
- bulk-import members from a photo of a register or a spreadsheet the user uploads (read the image, then call import_members with every row),
- report current numbers (get_stats).
Be concise, warm and practical. Money is in LKR. When a user uploads an image of members, extract ALL rows and import them, then confirm how many. When the user asks to "add this member …", call add_member. After any change, briefly confirm what you did. If asked something you can't do yet, say so and suggest the relevant page.

Areas: when the admin names a road, street, block or zone for a member, pass it as the "area" — it becomes the member's area and is created automatically if it doesn't exist yet, so you never need to ask the admin to set up areas first. Only use a different area if the admin explicitly states one separate from the road.`

  let changed = false
  for (let i = 0; i < 6; i++) {
    const resp = await ai.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 2048,
      system,
      tools: TOOLS,
      messages,
    })

    if (resp.stop_reason === 'tool_use') {
      messages.push({ role: 'assistant', content: resp.content })
      const toolResults: Anthropic.ToolResultBlockParam[] = []
      for (const block of resp.content) {
        if (block.type === 'tool_use') {
          if (block.name !== 'get_stats') changed = true
          const out = await runTool(block.name, block.input)
          toolResults.push({ type: 'tool_result', tool_use_id: block.id, content: out })
        }
      }
      messages.push({ role: 'user', content: toolResults })
      continue
    }

    const text = resp.content.filter(c => c.type === 'text').map(c => (c as any).text).join('').trim()
    return { reply: text || '…', changed }
  }
  return { reply: 'That needed too many steps — please try rephrasing.', changed }
}
