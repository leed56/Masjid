-- SaaS subscription plans
create table if not exists subscription_plans (
  id          text primary key,       -- 'free', 'basic', 'pro', 'enterprise'
  name        text not null,
  price_lkr   numeric(10,2) not null default 0,
  billing_cycle text not null default 'monthly',  -- 'monthly', 'annual'
  max_members int,                    -- null = unlimited
  features    jsonb not null default '{}',
  is_active   boolean not null default true,
  sort_order  int not null default 0
);

insert into subscription_plans (id, name, price_lkr, billing_cycle, max_members, sort_order) values
  ('free',       'Free',       0,       'monthly', 50,   0),
  ('basic',      'Basic',      1500,    'monthly', 200,  1),
  ('pro',        'Pro',        3500,    'monthly', null, 2),
  ('enterprise', 'Enterprise', 7500,    'monthly', null, 3)
on conflict (id) do nothing;

-- One subscription per masjid (current plan)
create table if not exists subscriptions (
  id              uuid primary key default gen_random_uuid(),
  masjid_id       uuid not null unique references masjids(id) on delete cascade,
  plan            text not null default 'free' references subscription_plans(id),
  status          text not null default 'active',   -- 'active', 'past_due', 'suspended', 'cancelled'
  started_at      timestamptz not null default now(),
  current_period_start timestamptz not null default now(),
  current_period_end   timestamptz,                  -- null = no expiry (free)
  trial_ends_at   timestamptz,
  cancelled_at    timestamptz,
  notes           text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

-- Invoice / payment history per masjid
create table if not exists subscription_invoices (
  id              uuid primary key default gen_random_uuid(),
  masjid_id       uuid not null references masjids(id) on delete cascade,
  subscription_id uuid not null references subscriptions(id) on delete cascade,
  plan            text not null,
  amount_lkr      numeric(10,2) not null,
  status          text not null default 'pending',  -- 'pending', 'paid', 'overdue', 'waived'
  due_date        date not null,
  paid_date       date,
  payment_method  text,                              -- 'bank_transfer', 'cash', 'online'
  reference       text,                              -- bank ref / receipt number
  notes           text,
  period_start    date not null,
  period_end      date not null,
  created_at      timestamptz not null default now()
);

-- RLS: only super_admins can touch billing tables
alter table subscription_plans    enable row level security;
alter table subscriptions         enable row level security;
alter table subscription_invoices enable row level security;

create policy "super_admin_all_plans"    on subscription_plans    for all using (exists(select 1 from super_admins where id = auth.uid()));
create policy "super_admin_all_subs"     on subscriptions         for all using (exists(select 1 from super_admins where id = auth.uid()));
create policy "super_admin_all_invoices" on subscription_invoices for all using (exists(select 1 from super_admins where id = auth.uid()));

-- Masjid admins can read their own subscription
create policy "masjid_read_own_sub"      on subscriptions for select using (
  masjid_id = (select masjid_id from masjid_users where user_id = auth.uid() limit 1)
);
