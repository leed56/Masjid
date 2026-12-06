-- Fee payment receipts
create table if not exists receipts (
  id              uuid primary key default gen_random_uuid(),
  masjid_id       uuid not null references masjids(id) on delete cascade,
  payment_id      uuid not null references payments(id) on delete cascade,
  member_id       uuid not null references members(id) on delete cascade,
  receipt_number  text not null,                 -- auto-generated: RCP-2024-00001
  issued_at       timestamptz not null default now(),
  amount          numeric(12,2) not null,
  payment_method  text not null,
  notes           text,
  voided          boolean not null default false,
  voided_at       timestamptz,
  voided_reason   text,
  created_at      timestamptz not null default now(),
  unique (masjid_id, receipt_number)
);

-- Running receipt counter per masjid (avoids gaps from failed transactions)
create table if not exists receipt_counters (
  masjid_id   uuid primary key references masjids(id) on delete cascade,
  last_number int  not null default 0
);

-- RLS
alter table receipts enable row level security;
create policy "masjid members see own receipts"
  on receipts for all
  using (masjid_id = (select masjid_id from masjid_users where user_id = auth.uid() limit 1));

alter table receipt_counters enable row level security;
create policy "masjid members see own counter"
  on receipt_counters for all
  using (masjid_id = (select masjid_id from masjid_users where user_id = auth.uid() limit 1));

-- Function to atomically issue next receipt number
create or replace function next_receipt_number(p_masjid_id uuid)
returns text language plpgsql security definer as $$
declare
  v_next int;
  v_year text := to_char(now(), 'YYYY');
begin
  insert into receipt_counters(masjid_id, last_number)
    values (p_masjid_id, 1)
    on conflict (masjid_id) do update
      set last_number = receipt_counters.last_number + 1
    returning last_number into v_next;
  return 'RCP-' || v_year || '-' || lpad(v_next::text, 5, '0');
end;
$$;
