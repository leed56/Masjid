-- Track when payment reminders were sent per fee record
alter table member_monthly_fees
  add column if not exists reminder_sent_at  timestamptz,
  add column if not exists reminder_count    int default 0;
