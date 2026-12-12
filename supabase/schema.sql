-- Optics Studios: Supabase schema for the production version.
-- The test version stores the same tables in the browser (lib/store.js).
-- Run this in Supabase: SQL Editor -> New query -> paste -> Run.

-- profiles: one row per auth user, with a role
create table if not exists profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null default '',
  phone text default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz default now()
);

create or replace function is_admin() returns boolean
language sql security definer stable as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

-- create a profile automatically when someone signs up
create or replace function handle_new_user() returns trigger
language plpgsql security definer as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''), coalesce(new.raw_user_meta_data->>'phone', ''));
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

create table if not exists categories (
  id text primary key,
  name text not null,
  blurb text
);

create table if not exists photos (
  id uuid primary key default gen_random_uuid(),
  category_id text references categories on delete set null,
  style text not null,               -- light-airy | moody | editorial | documentary
  title text not null,
  description text,
  storage_path text not null,        -- path in the 'portfolio' storage bucket
  created_at timestamptz default now()
);

create table if not exists packages (
  id text primary key,
  name text not null,
  price integer not null check (price >= 0),
  hours numeric not null,
  images integer not null,
  description text,
  categories text[] default '{}'
);

create table if not exists addons (
  id text primary key,
  name text not null,
  price integer not null check (price >= 0),
  description text
);

create table if not exists equipment (
  id text primary key,
  name text not null,
  type text not null,
  price integer not null check (price >= 0),
  stock integer not null check (stock >= 0),
  description text
);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users on delete set null,
  name text not null,
  email text not null,
  phone text not null,
  category_id text references categories,
  package_id text not null references packages,
  session_date date not null,
  session_time time not null,
  notes text default '',
  moodboard text[] default '{}',     -- storage paths in the 'moodboards' bucket
  status text not null default 'Pending' check (status in ('Pending', 'Confirmed', 'Completed', 'Cancelled')),
  deposit_paid boolean not null default false,
  total integer not null,
  created_at timestamptz default now()
);

-- A time slot can only be held by one active booking: the database itself
-- blocks double-booking, even if two people click at the same moment.
create unique index if not exists one_booking_per_slot
  on bookings (session_date, session_time)
  where status <> 'Cancelled';

create table if not exists booking_addons (
  booking_id uuid references bookings on delete cascade,
  addon_id text references addons,
  price integer not null,            -- price at time of booking
  primary key (booking_id, addon_id)
);

create table if not exists booking_equipment (
  booking_id uuid references bookings on delete cascade,
  equipment_id text references equipment,
  qty integer not null check (qty > 0),
  price integer not null,
  primary key (booking_id, equipment_id)
);

create table if not exists blocked_dates (
  date date primary key,
  reason text default 'Unavailable'
);

create table if not exists client_galleries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  booking_id uuid references bookings on delete set null,
  title text not null,
  created_at timestamptz default now()
);

create table if not exists gallery_photos (
  id uuid primary key default gen_random_uuid(),
  gallery_id uuid not null references client_galleries on delete cascade,
  storage_path text not null,        -- path in the private 'galleries' bucket
  favorite boolean not null default false,
  created_at timestamptz default now()
);

-- Row Level Security --------------------------------------------------------
alter table profiles enable row level security;
alter table categories enable row level security;
alter table photos enable row level security;
alter table packages enable row level security;
alter table addons enable row level security;
alter table equipment enable row level security;
alter table bookings enable row level security;
alter table booking_addons enable row level security;
alter table booking_equipment enable row level security;
alter table blocked_dates enable row level security;
alter table client_galleries enable row level security;
alter table gallery_photos enable row level security;

-- public catalog: anyone can read, only admins change
create policy "catalog read" on categories for select using (true);
create policy "catalog read" on photos for select using (true);
create policy "catalog read" on packages for select using (true);
create policy "catalog read" on addons for select using (true);
create policy "catalog read" on equipment for select using (true);
create policy "catalog read" on blocked_dates for select using (true);
create policy "admin write" on categories for all using (is_admin()) with check (is_admin());
create policy "admin write" on photos for all using (is_admin()) with check (is_admin());
create policy "admin write" on packages for all using (is_admin()) with check (is_admin());
create policy "admin write" on addons for all using (is_admin()) with check (is_admin());
create policy "admin write" on equipment for all using (is_admin()) with check (is_admin());
create policy "admin write" on blocked_dates for all using (is_admin()) with check (is_admin());

-- profiles
create policy "own profile" on profiles for select using (id = auth.uid() or is_admin());
create policy "update own profile" on profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = 'customer');

-- bookings: anyone (incl. guests) can create; customers see their own; admins see all
create policy "create booking" on bookings for insert with check (user_id is null or user_id = auth.uid());
create policy "see own bookings" on bookings for select using (user_id = auth.uid() or is_admin());
create policy "admin manage bookings" on bookings for update using (is_admin());
create policy "cancel own pending" on bookings for update using (user_id = auth.uid() and status = 'Pending') with check (status in ('Pending', 'Cancelled'));
-- Availability check needs to see taken slots without exposing customer details:
create or replace view taken_slots as
  select session_date, session_time from bookings where status <> 'Cancelled';
grant select on taken_slots to anon, authenticated;

create policy "booking lines insert" on booking_addons for insert with check (true);
create policy "booking lines read" on booking_addons for select using (
  is_admin() or exists (select 1 from bookings b where b.id = booking_id and b.user_id = auth.uid()));
create policy "booking gear insert" on booking_equipment for insert with check (true);
create policy "booking gear read" on booking_equipment for select using (true); -- needed for stock counts

-- galleries: private to the client, managed by admins
create policy "own galleries" on client_galleries for select using (user_id = auth.uid() or is_admin());
create policy "admin galleries" on client_galleries for all using (is_admin()) with check (is_admin());
create policy "own gallery photos" on gallery_photos for select using (
  is_admin() or exists (select 1 from client_galleries g where g.id = gallery_id and g.user_id = auth.uid()));
create policy "favorite own photos" on gallery_photos for update using (
  exists (select 1 from client_galleries g where g.id = gallery_id and g.user_id = auth.uid()));
create policy "admin gallery photos" on gallery_photos for all using (is_admin()) with check (is_admin());
