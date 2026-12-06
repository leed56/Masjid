-- Masjid-defined areas (roads, blocks, apartments, zones — whatever they use)
create table if not exists masjid_areas (
  id          uuid primary key default gen_random_uuid(),
  masjid_id   uuid not null references masjids(id) on delete cascade,
  name        text not null,
  sort_order  int  default 0,
  created_at  timestamptz default now(),
  unique (masjid_id, name)
);

alter table masjid_areas enable row level security;
create policy "masjid_areas_member_read" on masjid_areas for select
  using (get_my_role(masjid_id) is not null);
create policy "masjid_areas_admin_write" on masjid_areas for all
  using  (get_my_role(masjid_id) in ('super_admin','masjid_admin','secretary'))
  with check (get_my_role(masjid_id) in ('super_admin','masjid_admin','secretary'));

create index idx_masjid_areas on masjid_areas(masjid_id, sort_order);

-- Add location columns to members
alter table members
  add column if not exists area_id        uuid references masjid_areas(id),
  add column if not exists house_no       text,
  add column if not exists floor_no       text,
  add column if not exists building_name  text,
  add column if not exists landmark       text;

create index if not exists idx_members_area on members(area_id);
