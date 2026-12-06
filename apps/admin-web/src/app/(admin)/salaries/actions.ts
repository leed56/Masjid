'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getTodayColombo } from '@masjidhub/utils'

export async function createStaff(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const salary_amount = Number(formData.get('salary_amount'))
  if (!Number.isFinite(salary_amount) || salary_amount < 0) {
    throw new Error('Salary amount cannot be negative')
  }

  const { error } = await supabase.from('staff').insert({
    masjid_id:     (formData.get('masjid_id') as string)?.trim(),
    full_name:     (formData.get('full_name') as string)?.trim(),
    role:          formData.get('role') as string,
    phone:         (formData.get('phone') as string) || null,
    address:       (formData.get('address') as string) || null,
    start_date:    (formData.get('start_date') as string) || getTodayColombo(),
    salary_amount: Math.round(salary_amount * 100) / 100,
    salary_cycle:  formData.get('salary_cycle') as string,
    bank_details:  (formData.get('bank_details') as string) || null,
    status:        'active',
  })

  if (error) throw new Error(error.message)
  revalidatePath('/salaries')
  redirect('/salaries')
}

export async function recordSalaryPayment(formData: FormData) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const staff_id  = (formData.get('staff_id') as string)?.trim()
  const masjid_id = (formData.get('masjid_id') as string)?.trim()
  const fund_id   = (formData.get('fund_id') as string)?.trim()
  const basic     = Number(formData.get('basic_salary'))
  const allowance = Number(formData.get('allowance') ?? 0)
  const deduction = Number(formData.get('advance_deduction') ?? 0)
  const bonus     = Number(formData.get('bonus') ?? 0)
  const month     = Number(formData.get('month'))
  const year      = Number(formData.get('year'))
  const paid_date = (formData.get('paid_date') as string) || getTodayColombo()
  const method    = (formData.get('method') as string) || 'cash'
  const notes     = (formData.get('notes') as string) || null

  if (
    !Number.isFinite(basic) || basic < 0 ||
    !Number.isFinite(allowance) || allowance < 0 ||
    !Number.isFinite(deduction) || deduction < 0 ||
    !Number.isFinite(bonus) || bonus < 0
  ) {
    throw new Error('Salary components must be non-negative')
  }

  const { error } = await supabase.rpc('rpc_record_salary_payment', {
    p_masjid_id:         masjid_id,
    p_staff_id:          staff_id,
    p_fund_id:           fund_id,
    p_month:             month,
    p_year:              year,
    p_basic_salary:      basic,
    p_allowance:         allowance,
    p_advance_deduction: deduction,
    p_bonus:             bonus,
    p_paid_date:         paid_date,
    p_method:            method,
    p_notes:             notes,
  })
  if (error) throw new Error(error.message)

  revalidatePath('/salaries')
  revalidatePath('/expenses')
  revalidatePath('/funds')
  revalidatePath('/dashboard')
  redirect('/salaries')
}
