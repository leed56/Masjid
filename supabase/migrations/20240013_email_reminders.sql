-- Track automated email reminders per fee row
alter table member_monthly_fees
  add column if not exists email_reminded_at  timestamptz,
  add column if not exists email_remind_count int not null default 0;

-- Masjid email settings (stored on masjids table extension)
alter table masjids
  add column if not exists reminder_email_enabled  boolean not null default false,
  add column if not exists reminder_email_day       int     not null default 5,   -- day of month to send
  add column if not exists reminder_email_from_name text,                          -- "Al-Noor Masjid" shown in From
  add column if not exists resend_api_key_enc       text;                          -- encrypted API key (or use vault)

-- Log of each email send attempt
create table if not exists email_reminder_logs (
  id          uuid primary key default gen_random_uuid(),
  masjid_id   uuid not null references masjids(id) on delete cascade,
  member_id   uuid not null references members(id) on delete cascade,
  fee_ids     uuid[] not null,
  email       text not null,
  status      text not null default 'sent',   -- 'sent', 'failed', 'bounced'
  error       text,
  sent_at     timestamptz not null default now(),
  year        int not null,
  month       int not null
);

create index if not exists email_reminder_logs_masjid_idx on email_reminder_logs(masjid_id, year, month);

-- RLS
alter table email_reminder_logs enable row level security;
create policy "masjid_admin_see_own_logs"
  on email_reminder_logs for all
  using (masjid_id = (select masjid_id from masjid_users where user_id = auth.uid() limit 1));
