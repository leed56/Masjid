-- Welfare/support categories for targeted tracking and assistance
alter table members
  add column if not exists welfare_categories text[] default '{}';

create index if not exists idx_members_welfare on members using gin(welfare_categories);

comment on column members.welfare_categories is
  'Array of welfare flags: sister_under_care, yateem_fatherless, yateem_orphan, special_needs';
