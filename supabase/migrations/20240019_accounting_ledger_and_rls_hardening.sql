-- =============================================================================
-- MasjidHub LK — Migration 20240019:
-- Immutable Fund Ledger, Atomic Accounting RPCs & RLS Security Hardening
-- =============================================================================

-- ─── 1. FINANCIAL CONSTRAINTS & HOT-PATH INDEXES ─────────────────────────────

alter table payments            drop constraint if exists chk_payments_amount_pos;
alter table payments            add  constraint chk_payments_amount_pos       check (amount > 0) not valid;
alter table expenses            drop constraint if exists chk_expenses_amount_pos;
alter table expenses            add  constraint chk_expenses_amount_pos       check (amount > 0) not valid;
alter table collections         drop constraint if exists chk_collections_amount_pos;
alter table collections         add  constraint chk_collections_amount_pos    check (amount > 0) not valid;
alter table bills               drop constraint if exists chk_bills_amount_pos;
alter table bills               add  constraint chk_bills_amount_pos          check (amount > 0) not valid;
alter table project_donations   drop constraint if exists chk_proj_don_pos;
alter table project_donations   add  constraint chk_proj_don_pos              check (amount > 0) not valid;
alter table staff_salaries      drop constraint if exists chk_salaries_nonneg;
alter table staff_salaries      add  constraint chk_salaries_nonneg           check (basic_salary >= 0 and allowance >= 0 and advance_deduction >= 0 and bonus >= 0 and net_paid >= 0) not valid;

create index if not exists idx_masjid_users_user_status  on masjid_users (user_id, status);
create index if not exists idx_payments_masjid_date      on payments (masjid_id, payment_date desc);
create index if not exists idx_expenses_masjid_date      on expenses (masjid_id, expense_date desc);
create index if not exists idx_collections_masjid_date   on collections (masjid_id, collected_date desc);
create index if not exists idx_bills_masjid_paid         on bills (masjid_id, paid, due_date);
create index if not exists idx_staff_salaries_masjid_ym  on staff_salaries (masjid_id, year, month);

-- ─── 2. IMMUTABLE FUND LEDGER ────────────────────────────────────────────────

create table if not exists fund_transactions (
  id            uuid primary key default uuid_generate_v4(),
  masjid_id     uuid not null references masjids(id) on delete cascade,
  fund_id       uuid not null references funds(id) on delete restrict,
  direction     text not null check (direction in ('credit','debit')),
  amount        numeric(12,2) not null check (amount > 0),
  balance_after numeric(12,2) not null,
  source_type   text not null check (source_type in (
                  'payment','collection','expense','bill','salary','jumma','madarsa','ramadan',
                  'project_donation','transfer_in','transfer_out',
                  'payment_void_reversal','collection_delete_reversal','expense_delete_reversal','bill_delete_reversal'
                )),
  source_id     uuid,
  description   text,
  created_by    uuid references auth.users(id),
  created_at    timestamptz not null default now()
);

create index if not exists idx_fund_tx_masjid_created on fund_transactions (masjid_id, created_at desc);
create index if not exists idx_fund_tx_fund_created   on fund_transactions (fund_id, created_at desc);

alter table fund_transactions enable row level security;

drop policy if exists "admin/treasurer can view fund transactions" on fund_transactions;
create policy "admin/treasurer can view fund transactions"
  on fund_transactions for select
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin'));

-- Role assertion helper for SECURITY DEFINER RPCs
create or replace function assert_masjid_role(p_masjid_id uuid, p_roles text[])
returns void language plpgsql security definer set search_path = public as $$
declare
  v_role text;
  v_is_super boolean;
begin
  if auth.uid() is null then raise exception 'Unauthorized'; end if;
  select exists(select 1 from super_admins where id = auth.uid()) into v_is_super;
  if v_is_super then return; end if;

  v_role := get_my_role(p_masjid_id);
  if v_role is null or not (v_role = any(p_roles)) then
    raise exception 'Forbidden: insufficient role for masjid';
  end if;
end;
$$;

-- ─── 3. ATOMIC ACCOUNTING RPCs ───────────────────────────────────────────────

-- 3.1 Cash Payment (credits fund + ledger + monthly fee allocation + receipt + audit)
create or replace function rpc_record_cash_payment(
  p_masjid_id    uuid,
  p_member_id    uuid,
  p_fund_id      uuid,
  p_amount       numeric,
  p_payment_date date,
  p_notes        text default null,
  p_month_ids    uuid[] default '{}'
)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_amt numeric(12,2) := round(p_amount, 2);
  v_bal numeric(12,2);
  v_pay_id uuid;
  v_rec_id uuid;
  v_rec_no text;
  v_rem numeric(12,2);
  v_fee record;
  v_alloc numeric(12,2);
begin
  perform assert_masjid_role(p_masjid_id, array['masjid_admin','treasurer','collector']);
  if v_amt is null or v_amt <= 0 then raise exception 'Payment amount must be greater than zero'; end if;

  select current_balance into v_bal from funds
  where id = p_fund_id and masjid_id = p_masjid_id and status = 'active' for update;
  if not found then raise exception 'Active fund not found for this masjid'; end if;

  insert into payments (masjid_id, member_id, fund_id, amount, method, status, payment_date, collected_by, approved_by, notes)
  values (p_masjid_id, p_member_id, p_fund_id, v_amt, 'cash', 'approved',
          coalesce(p_payment_date, (now() at time zone 'Asia/Colombo')::date), v_user_id, v_user_id, nullif(trim(coalesce(p_notes,'')),''))
  returning id into v_pay_id;

  v_bal := round(v_bal + v_amt, 2);
  update funds set current_balance = v_bal where id = p_fund_id;

  insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
  values (p_masjid_id, p_fund_id, 'credit', v_amt, v_bal, 'payment', v_pay_id, coalesce(p_notes, 'Cash payment'), v_user_id);

  v_rem := v_amt;
  if array_length(p_month_ids, 1) > 0 then
    for v_fee in
      select id, amount_due, amount_paid from member_monthly_fees
      where id = any(p_month_ids) and masjid_id = p_masjid_id and member_id = p_member_id
      order by year asc, month asc for update
    loop
      exit when v_rem <= 0;
      v_alloc := least(v_rem, greatest(0, round(v_fee.amount_due - v_fee.amount_paid, 2)));
      if v_alloc > 0 then
        update member_monthly_fees
        set amount_paid = round(v_fee.amount_paid + v_alloc, 2),
            status = case when round(v_fee.amount_paid + v_alloc, 2) >= v_fee.amount_due then 'paid' else 'partially_paid' end
        where id = v_fee.id;
        v_rem := round(v_rem - v_alloc, 2);
      end if;
    end loop;
  end if;

  v_rec_no := next_receipt_number(p_masjid_id);
  insert into receipts (masjid_id, receipt_number, payment_id, member_id, amount, method, fund_id, received_by, approved_by)
  values (p_masjid_id, v_rec_no, v_pay_id, p_member_id, v_amt, 'cash', p_fund_id, v_user_id, v_user_id)
  returning id into v_rec_id;

  update payments set receipt_id = v_rec_id where id = v_pay_id;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (p_masjid_id, v_user_id, 'payment_recorded', 'payments', v_pay_id,
          jsonb_build_object('amount', v_amt, 'fund_id', p_fund_id, 'receipt_number', v_rec_no));

  return jsonb_build_object('payment_id', v_pay_id, 'receipt_id', v_rec_id, 'receipt_number', v_rec_no);
end;
$$;

-- 3.2 Approve Pending Bank Slip Payment (idempotent status guard + credits fund + receipt + audit)
create or replace function rpc_approve_payment(p_payment_id uuid, p_month_ids uuid[] default '{}')
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_pay record;
  v_bal numeric(12,2);
  v_rec_id uuid;
  v_rec_no text;
  v_rem numeric(12,2);
  v_fee record;
  v_alloc numeric(12,2);
begin
  select * into v_pay from payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  perform assert_masjid_role(v_pay.masjid_id, array['masjid_admin','treasurer']);
  if v_pay.status <> 'pending' then raise exception 'Only pending payments can be approved (status: %)', v_pay.status; end if;

  select current_balance into v_bal from funds where id = v_pay.fund_id and masjid_id = v_pay.masjid_id for update;
  if not found then raise exception 'Fund not found'; end if;

  update payments set status = 'approved', approved_by = v_user_id where id = v_pay.id;

  v_bal := round(v_bal + v_pay.amount, 2);
  update funds set current_balance = v_bal where id = v_pay.fund_id;

  insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
  values (v_pay.masjid_id, v_pay.fund_id, 'credit', v_pay.amount, v_bal, 'payment', v_pay.id, 'Approved ' || v_pay.method, v_user_id);

  v_rem := v_pay.amount;
  for v_fee in
    select id, amount_due, amount_paid from member_monthly_fees
    where masjid_id = v_pay.masjid_id and member_id = v_pay.member_id
      and (
        (array_length(p_month_ids, 1) > 0 and id = any(p_month_ids))
        or (coalesce(array_length(p_month_ids, 1), 0) = 0 and status in ('unpaid','partially_paid','overdue'))
      )
    order by year asc, month asc for update
  loop
    exit when v_rem <= 0;
    v_alloc := least(v_rem, greatest(0, round(v_fee.amount_due - v_fee.amount_paid, 2)));
    if v_alloc > 0 then
      update member_monthly_fees
      set amount_paid = round(v_fee.amount_paid + v_alloc, 2),
          status = case when round(v_fee.amount_paid + v_alloc, 2) >= v_fee.amount_due then 'paid' else 'partially_paid' end
      where id = v_fee.id;
      v_rem := round(v_rem - v_alloc, 2);
    end if;
  end loop;

  v_rec_no := next_receipt_number(v_pay.masjid_id);
  insert into receipts (masjid_id, receipt_number, payment_id, member_id, amount, method, fund_id, received_by, approved_by)
  values (v_pay.masjid_id, v_rec_no, v_pay.id, v_pay.member_id, v_pay.amount, v_pay.method, v_pay.fund_id, coalesce(v_pay.collected_by, v_user_id), v_user_id)
  returning id into v_rec_id;

  update payments set receipt_id = v_rec_id where id = v_pay.id;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (v_pay.masjid_id, v_user_id, 'payment_approved', 'payments', v_pay.id,
          jsonb_build_object('status','pending'), jsonb_build_object('status','approved','receipt_number',v_rec_no));

  return jsonb_build_object('payment_id', v_pay.id, 'receipt_id', v_rec_id, 'receipt_number', v_rec_no);
end;
$$;

-- 3.3 Reject Pending Payment
create or replace function rpc_reject_payment(p_payment_id uuid, p_reason text, p_notes text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_pay record;
begin
  select * into v_pay from payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  perform assert_masjid_role(v_pay.masjid_id, array['masjid_admin','treasurer']);
  if v_pay.status <> 'pending' then raise exception 'Only pending payments can be rejected'; end if;

  update payments set status = 'rejected', rejection_reason = p_reason, rejection_notes = p_notes, approved_by = v_user_id where id = v_pay.id;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, before_data, after_data)
  values (v_pay.masjid_id, v_user_id, 'payment_rejected', 'payments', v_pay.id,
          jsonb_build_object('status','pending'), jsonb_build_object('status','rejected','reason',p_reason));
end;
$$;

-- 3.4 Void Approved Payment / Receipt (reverses fund balance + ledger + receipt + audit)
create or replace function rpc_void_payment(p_payment_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_pay record;
  v_bal numeric(12,2);
begin
  if p_reason is null or length(trim(p_reason)) < 3 then raise exception 'Void reason is required'; end if;
  select * into v_pay from payments where id = p_payment_id for update;
  if not found then raise exception 'Payment not found'; end if;
  perform assert_masjid_role(v_pay.masjid_id, array['masjid_admin','treasurer']);
  if v_pay.status <> 'approved' then raise exception 'Only approved payments can be voided'; end if;

  select current_balance into v_bal from funds where id = v_pay.fund_id and masjid_id = v_pay.masjid_id for update;
  v_bal := round(v_bal - v_pay.amount, 2);
  update funds set current_balance = v_bal where id = v_pay.fund_id;

  update payments set status = 'voided' where id = v_pay.id;
  update receipts set voided = true, void_reason = trim(p_reason) where payment_id = v_pay.id;

  insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
  values (v_pay.masjid_id, v_pay.fund_id, 'debit', v_pay.amount, v_bal, 'payment_void_reversal', v_pay.id, 'Voided: ' || trim(p_reason), v_user_id);

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (v_pay.masjid_id, v_user_id, 'payment_voided', 'payments', v_pay.id, jsonb_build_object('amount', v_pay.amount, 'reason', trim(p_reason)));
end;
$$;

-- 3.5 Atomic Fund Transfer (enforces amount > 0, non-restricted source, same masjid, deadlock-safe locking)
create or replace function rpc_transfer_funds(p_masjid_id uuid, p_from_fund_id uuid, p_to_fund_id uuid, p_amount numeric, p_notes text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_amt numeric(12,2) := round(p_amount, 2);
  v_from record;
  v_to record;
  v_from_after numeric(12,2);
  v_to_after numeric(12,2);
begin
  perform assert_masjid_role(p_masjid_id, array['masjid_admin','treasurer']);
  if p_from_fund_id = p_to_fund_id then raise exception 'Cannot transfer to the same fund'; end if;
  if v_amt is null or v_amt <= 0 then raise exception 'Transfer amount must be greater than zero'; end if;

  if p_from_fund_id < p_to_fund_id then
    select * into v_from from funds where id = p_from_fund_id and masjid_id = p_masjid_id and status = 'active' for update;
    select * into v_to   from funds where id = p_to_fund_id   and masjid_id = p_masjid_id and status = 'active' for update;
  else
    select * into v_to   from funds where id = p_to_fund_id   and masjid_id = p_masjid_id and status = 'active' for update;
    select * into v_from from funds where id = p_from_fund_id and masjid_id = p_masjid_id and status = 'active' for update;
  end if;

  if v_from.id is null or v_to.id is null then raise exception 'Both funds must be active and belong to this masjid'; end if;
  if v_from.is_restricted then raise exception 'Cannot transfer out of restricted fund (%)', v_from.name; end if;
  if v_from.current_balance < v_amt then raise exception 'Insufficient balance in %', v_from.name; end if;

  v_from_after := round(v_from.current_balance - v_amt, 2);
  v_to_after   := round(v_to.current_balance + v_amt, 2);
  update funds set current_balance = v_from_after where id = v_from.id;
  update funds set current_balance = v_to_after   where id = v_to.id;

  insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
  values
    (p_masjid_id, v_from.id, 'debit',  v_amt, v_from_after, 'transfer_out', v_to.id,   coalesce(p_notes, 'Transfer to ' || v_to.name), v_user_id),
    (p_masjid_id, v_to.id,   'credit', v_amt, v_to_after,   'transfer_in',  v_from.id, coalesce(p_notes, 'Transfer from ' || v_from.name), v_user_id);

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (p_masjid_id, v_user_id, 'fund_transfer', 'funds', v_from.id,
          jsonb_build_object('from', v_from.name, 'to', v_to.name, 'amount', v_amt, 'notes', p_notes));
end;
$$;

-- 3.6 Expenses (Create, Approve, Soft Delete with Fund Refund)
create or replace function rpc_create_expense(
  p_masjid_id uuid, p_fund_id uuid, p_category text, p_amount numeric, p_expense_date date,
  p_paid_to text default null, p_method text default 'cash', p_bill_url text default null,
  p_notes text default null, p_status text default 'approved'
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_amt numeric(12,2) := round(p_amount, 2);
  v_bal numeric(12,2);
  v_exp_id uuid;
begin
  perform assert_masjid_role(p_masjid_id, array['masjid_admin','treasurer']);
  if v_amt is null or v_amt <= 0 then raise exception 'Expense amount must be greater than zero'; end if;
  if p_status not in ('draft','pending','approved','paid') then raise exception 'Invalid status'; end if;

  select current_balance into v_bal from funds where id = p_fund_id and masjid_id = p_masjid_id and status = 'active' for update;
  if not found then raise exception 'Active fund not found'; end if;

  insert into expenses (masjid_id, fund_id, category, amount, expense_date, paid_to, method, bill_url, notes, status, approved_by)
  values (p_masjid_id, p_fund_id, p_category, v_amt, coalesce(p_expense_date, (now() at time zone 'Asia/Colombo')::date),
          p_paid_to, p_method, p_bill_url, p_notes, p_status, case when p_status in ('approved','paid') then v_user_id else null end)
  returning id into v_exp_id;

  if p_status in ('approved','paid') then
    v_bal := round(v_bal - v_amt, 2);
    update funds set current_balance = v_bal where id = p_fund_id;
    insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
    values (p_masjid_id, p_fund_id, 'debit', v_amt, v_bal, 'expense', v_exp_id, p_category, v_user_id);
  end if;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (p_masjid_id, v_user_id, 'expense_created', 'expenses', v_exp_id, jsonb_build_object('amount', v_amt, 'category', p_category, 'status', p_status));
  return v_exp_id;
end;
$$;

create or replace function rpc_approve_expense(p_expense_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_exp record;
  v_bal numeric(12,2);
begin
  select * into v_exp from expenses where id = p_expense_id and deleted_at is null for update;
  if not found then raise exception 'Expense not found'; end if;
  perform assert_masjid_role(v_exp.masjid_id, array['masjid_admin','treasurer']);
  if v_exp.status <> 'pending' then raise exception 'Only pending expenses can be approved'; end if;

  select current_balance into v_bal from funds where id = v_exp.fund_id and masjid_id = v_exp.masjid_id for update;
  v_bal := round(v_bal - v_exp.amount, 2);
  update funds set current_balance = v_bal where id = v_exp.fund_id;
  update expenses set status = 'approved', approved_by = v_user_id where id = v_exp.id;

  insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
  values (v_exp.masjid_id, v_exp.fund_id, 'debit', v_exp.amount, v_bal, 'expense', v_exp.id, v_exp.category, v_user_id);

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (v_exp.masjid_id, v_user_id, 'expense_approved', 'expenses', v_exp.id, jsonb_build_object('amount', v_exp.amount));
end;
$$;

create or replace function rpc_soft_delete_expense(p_expense_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_exp record;
  v_bal numeric(12,2);
begin
  select * into v_exp from expenses where id = p_expense_id and deleted_at is null for update;
  if not found then raise exception 'Expense not found'; end if;
  perform assert_masjid_role(v_exp.masjid_id, array['masjid_admin','treasurer']);

  if v_exp.status in ('approved','paid') then
    select current_balance into v_bal from funds where id = v_exp.fund_id and masjid_id = v_exp.masjid_id for update;
    v_bal := round(v_bal + v_exp.amount, 2);
    update funds set current_balance = v_bal where id = v_exp.fund_id;
    insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
    values (v_exp.masjid_id, v_exp.fund_id, 'credit', v_exp.amount, v_bal, 'expense_delete_reversal', v_exp.id, 'Reversed deleted expense', v_user_id);
  end if;

  update expenses set deleted_at = now() where id = v_exp.id;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (v_exp.masjid_id, v_user_id, 'expense_deleted', 'expenses', v_exp.id, jsonb_build_object('amount', v_exp.amount, 'refunded', v_exp.status in ('approved','paid')));
end;
$$;

-- 3.7 Atomic Collection Create & Delete
create or replace function rpc_create_collection(
  p_masjid_id uuid, p_fund_id uuid, p_type text, p_title text, p_amount numeric,
  p_collected_date date, p_donor_name text default null, p_donor_phone text default null,
  p_reference_no text default null, p_notes text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_amt numeric(12,2) := round(p_amount, 2);
  v_bal numeric(12,2);
  v_id uuid;
begin
  perform assert_masjid_role(p_masjid_id, array['masjid_admin','treasurer','collector']);
  if v_amt is null or v_amt <= 0 then raise exception 'Collection amount must be greater than zero'; end if;

  insert into collections (masjid_id, fund_id, type, title, amount, collected_date, collected_by, donor_name, donor_phone, reference_no, notes)
  values (p_masjid_id, p_fund_id, p_type, p_title, v_amt, coalesce(p_collected_date, (now() at time zone 'Asia/Colombo')::date),
          v_user_id, p_donor_name, p_donor_phone, p_reference_no, p_notes)
  returning id into v_id;

  if p_fund_id is not null then
    select current_balance into v_bal from funds where id = p_fund_id and masjid_id = p_masjid_id and status = 'active' for update;
    if found then
      v_bal := round(v_bal + v_amt, 2);
      update funds set current_balance = v_bal where id = p_fund_id;
      insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
      values (p_masjid_id, p_fund_id, 'credit', v_amt, v_bal, 'collection', v_id, coalesce(p_title, p_type), v_user_id);
    end if;
  end if;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (p_masjid_id, v_user_id, 'collection_created', 'collections', v_id, jsonb_build_object('amount', v_amt, 'type', p_type));
  return v_id;
end;
$$;

create or replace function rpc_delete_collection(p_collection_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_row record;
  v_bal numeric(12,2);
begin
  select * into v_row from collections where id = p_collection_id for update;
  if not found then raise exception 'Collection not found'; end if;
  perform assert_masjid_role(v_row.masjid_id, array['masjid_admin','treasurer']);

  if v_row.fund_id is not null and v_row.amount > 0 then
    select current_balance into v_bal from funds where id = v_row.fund_id and masjid_id = v_row.masjid_id for update;
    if found then
      v_bal := round(v_bal - v_row.amount, 2);
      update funds set current_balance = v_bal where id = v_row.fund_id;
      insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
      values (v_row.masjid_id, v_row.fund_id, 'debit', v_row.amount, v_bal, 'collection_delete_reversal', v_row.id, 'Deleted collection', v_user_id);
    end if;
  end if;

  delete from collections where id = v_row.id;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (v_row.masjid_id, v_user_id, 'collection_deleted', 'collections', v_row.id, jsonb_build_object('amount', v_row.amount));
end;
$$;

-- 3.8 Atomic Bill Mark Paid & Delete (with full expense/fund reversal)
create or replace function rpc_mark_bill_paid(p_bill_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_bill record;
  v_bal numeric(12,2);
  v_exp_id uuid;
  v_cat text;
  v_today date := (now() at time zone 'Asia/Colombo')::date;
begin
  select * into v_bill from bills where id = p_bill_id for update;
  if not found then raise exception 'Bill not found'; end if;
  perform assert_masjid_role(v_bill.masjid_id, array['masjid_admin','treasurer']);
  if v_bill.paid then raise exception 'Bill is already marked as paid'; end if;

  if v_bill.fund_id is not null and v_bill.amount > 0 then
    select current_balance into v_bal from funds where id = v_bill.fund_id and masjid_id = v_bill.masjid_id and status = 'active' for update;
    if not found then raise exception 'Active fund not found for bill'; end if;

    v_cat := case v_bill.utility_type
      when 'electricity' then 'electricity'
      when 'water'       then 'water'
      when 'internet'    then 'internet'
      when 'telephone'   then 'internet'
      else 'other'
    end;

    insert into expenses (masjid_id, fund_id, category, amount, expense_date, paid_to, method, status, approved_by, notes)
    values (v_bill.masjid_id, v_bill.fund_id, v_cat, v_bill.amount, v_today, v_bill.provider, 'bank', 'paid', v_user_id,
            'Bill payment — ' || v_bill.utility_type || coalesce(' (' || v_bill.billing_period || ')', ''))
    returning id into v_exp_id;

    v_bal := round(v_bal - v_bill.amount, 2);
    update funds set current_balance = v_bal where id = v_bill.fund_id;

    insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
    values (v_bill.masjid_id, v_bill.fund_id, 'debit', v_bill.amount, v_bal, 'bill', v_bill.id, 'Bill: ' || v_bill.utility_type, v_user_id);
  end if;

  update bills set paid = true, paid_date = v_today, expense_id = v_exp_id where id = v_bill.id;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (v_bill.masjid_id, v_user_id, 'bill_paid', 'bills', v_bill.id, jsonb_build_object('amount', v_bill.amount, 'expense_id', v_exp_id));
end;
$$;

create or replace function rpc_delete_bill(p_bill_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_bill record;
  v_bal numeric(12,2);
begin
  select * into v_bill from bills where id = p_bill_id for update;
  if not found then raise exception 'Bill not found'; end if;
  perform assert_masjid_role(v_bill.masjid_id, array['masjid_admin','treasurer']);

  if v_bill.paid and v_bill.fund_id is not null and v_bill.amount > 0 then
    select current_balance into v_bal from funds where id = v_bill.fund_id and masjid_id = v_bill.masjid_id for update;
    if found then
      v_bal := round(v_bal + v_bill.amount, 2);
      update funds set current_balance = v_bal where id = v_bill.fund_id;
      insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
      values (v_bill.masjid_id, v_bill.fund_id, 'credit', v_bill.amount, v_bal, 'bill_delete_reversal', v_bill.id, 'Reversed deleted paid bill', v_user_id);
    end if;
    if v_bill.expense_id is not null then
      update expenses set deleted_at = now() where id = v_bill.expense_id;
    end if;
  end if;

  delete from bills where id = v_bill.id;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (v_bill.masjid_id, v_user_id, 'bill_deleted', 'bills', v_bill.id, jsonb_build_object('amount', v_bill.amount, 'was_paid', v_bill.paid));
end;
$$;

-- 3.9 Atomic Salary Payment (prevents duplicate month double-debit)
create or replace function rpc_record_salary_payment(
  p_masjid_id uuid, p_staff_id uuid, p_fund_id uuid, p_month integer, p_year integer,
  p_basic_salary numeric, p_allowance numeric default 0, p_advance_deduction numeric default 0,
  p_bonus numeric default 0, p_paid_date date default null, p_method text default 'cash', p_notes text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_staff record;
  v_existing record;
  v_net numeric(12,2);
  v_bal numeric(12,2);
  v_sal_id uuid;
  v_cat text;
begin
  perform assert_masjid_role(p_masjid_id, array['masjid_admin','treasurer']);
  if p_basic_salary < 0 or p_allowance < 0 or p_advance_deduction < 0 or p_bonus < 0 then
    raise exception 'Salary components cannot be negative';
  end if;
  v_net := round(p_basic_salary + p_allowance + p_bonus - p_advance_deduction, 2);
  if v_net <= 0 then raise exception 'Net salary must be greater than zero'; end if;

  select * into v_staff from staff where id = p_staff_id and masjid_id = p_masjid_id;
  if not found then raise exception 'Staff not found'; end if;

  select * into v_existing from staff_salaries where staff_id = p_staff_id and year = p_year and month = p_month for update;
  if found and v_existing.paid then
    raise exception 'Salary for % (% / %) is already paid', v_staff.full_name, p_month, p_year;
  end if;

  select current_balance into v_bal from funds where id = p_fund_id and masjid_id = p_masjid_id and status = 'active' for update;
  if not found then raise exception 'Active fund not found'; end if;

  insert into staff_salaries (staff_id, masjid_id, month, year, basic_salary, allowance, advance_deduction, bonus, net_paid, paid_date, method, notes, paid)
  values (p_staff_id, p_masjid_id, p_month, p_year, round(p_basic_salary,2), round(p_allowance,2), round(p_advance_deduction,2), round(p_bonus,2),
          v_net, coalesce(p_paid_date, (now() at time zone 'Asia/Colombo')::date), p_method, p_notes, true)
  on conflict (staff_id, year, month) do update set
    basic_salary = excluded.basic_salary, allowance = excluded.allowance, advance_deduction = excluded.advance_deduction,
    bonus = excluded.bonus, net_paid = excluded.net_paid, paid_date = excluded.paid_date, method = excluded.method, notes = excluded.notes, paid = true
  returning id into v_sal_id;

  v_cat := case v_staff.role
    when 'head_moulavi' then 'head_moulavi_salary' when 'muazzin' then 'muazzin_salary'
    when 'assistant_moulavi' then 'assistant_moulavi_salary' when 'madarsa_teacher' then 'madarsa_teacher_salary'
    when 'cleaner' then 'cleaner_salary' when 'security' then 'security_salary' else 'other'
  end;

  insert into expenses (masjid_id, fund_id, category, amount, expense_date, paid_to, method, notes, status, approved_by)
  values (p_masjid_id, p_fund_id, v_cat, v_net, coalesce(p_paid_date, (now() at time zone 'Asia/Colombo')::date),
          v_staff.full_name, p_method, 'Salary for ' || p_month::text || '/' || p_year::text, 'paid', v_user_id);

  v_bal := round(v_bal - v_net, 2);
  update funds set current_balance = v_bal where id = p_fund_id;

  insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
  values (p_masjid_id, p_fund_id, 'debit', v_net, v_bal, 'salary', v_sal_id, 'Salary: ' || v_staff.full_name, v_user_id);

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (p_masjid_id, v_user_id, 'salary_paid', 'staff_salaries', v_sal_id, jsonb_build_object('staff', v_staff.full_name, 'net_paid', v_net));
  return v_sal_id;
end;
$$;

-- 3.10 Atomic Jumma Guest Fee Payment (fixes expenses.created_by bug)
create or replace function rpc_mark_jumma_fee_paid(p_program_id uuid, p_fund_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_prog record;
  v_bal numeric(12,2);
begin
  select * into v_prog from jumma_programs where id = p_program_id for update;
  if not found then raise exception 'Jumma program not found'; end if;
  perform assert_masjid_role(v_prog.masjid_id, array['masjid_admin','treasurer','secretary']);
  if v_prog.fee_paid then raise exception 'Jumma fee already paid'; end if;
  if v_prog.fee_amount is null or v_prog.fee_amount <= 0 then raise exception 'Fee amount must be > 0'; end if;

  select current_balance into v_bal from funds where id = p_fund_id and masjid_id = v_prog.masjid_id and status = 'active' for update;
  if not found then raise exception 'Active fund not found'; end if;

  update jumma_programs set fee_paid = true where id = v_prog.id;

  insert into expenses (masjid_id, fund_id, category, amount, expense_date, paid_to, method, notes, status, approved_by)
  values (v_prog.masjid_id, p_fund_id, 'jumma_guest_payment', v_prog.fee_amount, (now() at time zone 'Asia/Colombo')::date,
          v_prog.moulavi_name, 'cash', 'Jumma guest fee (' || v_prog.jumma_date::text || ')', 'paid', v_user_id);

  v_bal := round(v_bal - v_prog.fee_amount, 2);
  update funds set current_balance = v_bal where id = p_fund_id;

  insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
  values (v_prog.masjid_id, p_fund_id, 'debit', v_prog.fee_amount, v_bal, 'jumma', v_prog.id, 'Jumma fee: ' || v_prog.moulavi_name, v_user_id);

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (v_prog.masjid_id, v_user_id, 'jumma_fee_paid', 'jumma_programs', v_prog.id, jsonb_build_object('amount', v_prog.fee_amount));
end;
$$;

-- 3.11 Atomic Project Donation
create or replace function rpc_record_project_donation(
  p_masjid_id uuid, p_project_id uuid, p_fund_id uuid, p_donor_name text,
  p_amount numeric, p_method text default 'cash', p_donor_phone text default null,
  p_donated_at date default null, p_notes text default null
)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user_id uuid := auth.uid();
  v_amt numeric(12,2) := round(p_amount, 2);
  v_proj record;
  v_bal numeric(12,2);
  v_don_id uuid;
begin
  perform assert_masjid_role(p_masjid_id, array['masjid_admin','treasurer','secretary']);
  if v_amt is null or v_amt <= 0 then raise exception 'Donation amount must be greater than zero'; end if;

  select * into v_proj from development_projects where id = p_project_id and masjid_id = p_masjid_id for update;
  if not found then raise exception 'Project not found'; end if;

  insert into project_donations (masjid_id, project_id, donor_name, donor_phone, amount, method, donated_at, notes)
  values (p_masjid_id, p_project_id, trim(p_donor_name), p_donor_phone, v_amt, p_method,
          coalesce(p_donated_at, (now() at time zone 'Asia/Colombo')::date), p_notes)
  returning id into v_don_id;

  update development_projects set raised_amount = round(raised_amount + v_amt, 2) where id = p_project_id;

  if p_fund_id is not null then
    select current_balance into v_bal from funds where id = p_fund_id and masjid_id = p_masjid_id and status = 'active' for update;
    if found then
      v_bal := round(v_bal + v_amt, 2);
      update funds set current_balance = v_bal where id = p_fund_id;
      insert into fund_transactions (masjid_id, fund_id, direction, amount, balance_after, source_type, source_id, description, created_by)
      values (p_masjid_id, p_fund_id, 'credit', v_amt, v_bal, 'project_donation', v_don_id, 'Donation: ' || v_proj.title, v_user_id);
    end if;
  end if;

  insert into audit_logs (masjid_id, actor_user_id, action, entity_type, entity_id, after_data)
  values (p_masjid_id, v_user_id, 'project_donation_recorded', 'development_projects', p_project_id,
          jsonb_build_object('amount', v_amt, 'donor', trim(p_donor_name)));
  return v_don_id;
end;
$$;

-- ─── 4. RLS SECURITY HARDENING ───────────────────────────────────────────────

-- 4.1 Lock down receipts & receipt_counters (drop wide-open FOR ALL from 20240011)
drop policy if exists "masjid members see own receipts" on receipts;
drop policy if exists "masjid members manage counters" on receipt_counters;

create policy "admin/treasurer/collector can insert receipts"
  on receipts for insert
  with check (get_my_role(masjid_id) in ('masjid_admin','treasurer','collector','super_admin'));

create policy "admin/treasurer can update receipts"
  on receipts for update
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin'))
  with check (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin'));

create policy "admin/treasurer can view receipt counters"
  on receipt_counters for select
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin'));

-- 4.2 Enable RLS on families
alter table families enable row level security;
drop policy if exists "masjid staff can view families" on families;
create policy "masjid staff can view families"
  on families for select
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','secretary','collector','super_admin'));
drop policy if exists "admin/secretary can manage families" on families;
create policy "admin/secretary can manage families"
  on families for all
  using (get_my_role(masjid_id) in ('masjid_admin','secretary','super_admin'))
  with check (get_my_role(masjid_id) in ('masjid_admin','secretary','super_admin'));

-- 4.3 Add missing write policies for member_monthly_fees & fix expenses soft-delete
drop policy if exists "admin/treasurer/collector can manage monthly fees" on member_monthly_fees;
create policy "admin/treasurer/collector can manage monthly fees"
  on member_monthly_fees for all
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','secretary','collector','super_admin'))
  with check (get_my_role(masjid_id) in ('masjid_admin','treasurer','secretary','collector','super_admin'));

drop policy if exists "admin/treasurer can manage expenses" on expenses;
create policy "admin/treasurer can view active expenses"
  on expenses for select
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin') and deleted_at is null);
create policy "admin/treasurer can insert expenses"
  on expenses for insert
  with check (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin'));
create policy "admin/treasurer can update expenses"
  on expenses for update
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin'))
  with check (get_my_role(masjid_id) in ('masjid_admin','treasurer','super_admin'));

-- 4.4 Tighten audit_logs & email_reminder_logs
drop policy if exists "system can insert audit logs" on audit_logs;
create policy "masjid staff can insert own audit logs"
  on audit_logs for insert
  with check (actor_user_id = auth.uid() and get_my_role(masjid_id) in ('masjid_admin','treasurer','secretary','collector','super_admin'));

drop policy if exists "masjid members view email reminder logs" on email_reminder_logs;
create policy "admin/treasurer/secretary view email reminder logs"
  on email_reminder_logs for select
  using (get_my_role(masjid_id) in ('masjid_admin','treasurer','secretary','super_admin'));
