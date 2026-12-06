'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

/**
 * Issue a receipt for a payment. Called when admin approves a slip or records a direct payment.
 * Safe to call multiple times — skips if receipt already exists for this payment.
 */
export async function issueReceipt(paymentId: string) {
  const supabase = await createClient()

  // Fetch masjid_id + payment details
  const { data: payment } = await supabase
    .from('payments')
    .select('id, masjid_id, member_id, amount, receipt_id')
    .eq('id', paymentId)
    .single()

  if (!payment) throw new Error('Payment not found')
  if (payment.receipt_id) return { receiptId: payment.receipt_id }  // already issued

  // Get next receipt number (atomic DB function)
  const { data: receiptNumber } = await supabase
    .rpc('next_receipt_number', { p_masjid_id: payment.masjid_id })

  // Insert receipt
  const { data: receipt, error } = await supabase
    .from('receipts')
    .insert({
      masjid_id:      payment.masjid_id,
      payment_id:     payment.id,
      member_id:      payment.member_id,
      receipt_number: receiptNumber,
      amount:         payment.amount,
      payment_method: 'cash',  // will be updated below
    })
    .select('id')
    .single()

  if (error || !receipt) throw new Error('Failed to create receipt')

  // Link receipt back onto the payment row
  await supabase
    .from('payments')
    .update({ receipt_id: receipt.id })
    .eq('id', paymentId)

  revalidatePath('/payments')
  return { receiptId: receipt.id }
}

export async function voidReceipt(receiptId: string, reason: string) {
  const supabase = await createClient()
  await supabase
    .from('receipts')
    .update({ voided: true, void_reason: reason })
    .eq('id', receiptId)
  revalidatePath('/payments')
}
