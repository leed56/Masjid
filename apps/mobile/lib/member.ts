import * as SecureStore from 'expo-secure-store'
import { supabase } from './supabase'

export interface MemberRecord {
  id: string
  masjid_id: string
  member_code: string
  full_name: string
  phone: string | null
  email: string | null
  whatsapp: string | null
  address: string | null
  monthly_fee_amount: number | null
}

const SELECTED_KEY = 'selected_member_id'

/** Links the logged-in phone to matching members and returns them. */
export async function claimMembers(): Promise<MemberRecord[]> {
  const { data, error } = await supabase.rpc('claim_member')
  if (error) throw error
  return (data ?? []) as MemberRecord[]
}

/** Members already linked to this auth user (RLS-scoped to own records). */
export async function getLinkedMembers(): Promise<MemberRecord[]> {
  const { data } = await supabase
    .from('members')
    .select('id, masjid_id, member_code, full_name, phone, email, whatsapp, address, monthly_fee_amount')
    .order('full_name')
  return (data ?? []) as MemberRecord[]
}

export async function getSelectedMemberId(): Promise<string | null> {
  return SecureStore.getItemAsync(SELECTED_KEY)
}

export async function setSelectedMemberId(id: string): Promise<void> {
  await SecureStore.setItemAsync(SELECTED_KEY, id)
}

/** Returns the currently-selected member, falling back to the first linked one. */
export async function getActiveMember(): Promise<MemberRecord | null> {
  const members = await getLinkedMembers()
  if (members.length === 0) return null
  const selected = await getSelectedMemberId()
  return members.find(m => m.id === selected) ?? members[0]
}
