-- Optics Studios: run AFTER schema.sql.
-- Adds the booking rules that run on the server, photo storage for client
-- galleries, and the sample data + test accounts (generated from lib/seed.js by scripts/make-setup-sql.mjs).
-- Safe to run more than once.

-- 1. Profiles keep the email (so the admin can pick a client) -------------
alter table profiles add column if not exists email text;
update profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone, email)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          coalesce(new.raw_user_meta_data->>'phone', ''),
          new.email)
  on conflict (id) do nothing;
  -- link bookings made as a guest with the same email
  update bookings set user_id = new.id
   where user_id is null and lower(email) = lower(new.email);
  return new;
end;
$$;

-- 2. Public availability: which times/equipment are taken, no customer details
drop view if exists taken_slots;
drop view if exists availability;
create view availability as
select b.session_date,
       to_char(b.session_time, 'HH24:MI') as session_time,
       b.package_id,
       exists (select 1 from booking_addons a where a.booking_id = b.id and a.addon_id = 'extra-hour') as extra_hour,
       coalesce((select jsonb_agg(jsonb_build_object('id', e.equipment_id, 'qty', e.qty))
                   from booking_equipment e where e.booking_id = b.id), '[]'::jsonb) as equipment
  from bookings b
 where b.status <> 'Cancelled';
grant select on availability to anon, authenticated;

-- 3. create_booking: every rule is checked here, on the server ------------
-- The client can't skip a check or change a price. The table lock means two
-- people clicking "Request booking" at the same moment can't both get a slot.
create or replace function create_booking(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_pkg packages%rowtype;
  v_date date;
  v_time time;
  v_addons text[] := coalesce(array(select jsonb_array_elements_text(coalesce(p->'addons', '[]'::jsonb))), '{}');
  v_start int;
  v_len int;
  v_total int;
  v_id uuid;
  v_item record;
  v_free int;
  v_now timestamp := now() at time zone 'America/Los_Angeles';
begin
  lock table bookings in share row exclusive mode;

  select * into v_pkg from packages where id = p->>'packageId';
  if not found then raise exception 'Choose a package.'; end if;
  if coalesce(trim(p->>'name'), '') = '' then raise exception 'Enter your name.'; end if;
  if coalesce(p->>'email', '') !~ '^\S+@\S+\.\S+$' then raise exception 'Enter a valid email address.'; end if;
  if coalesce(p->>'phone', '') !~ '^[\d\s()+-]{7,}$' then raise exception 'Enter a valid phone number.'; end if;

  begin
    v_date := (p->>'date')::date;
    v_time := (p->>'time')::time;
  exception when others then
    raise exception 'Choose a date and time.';
  end;
  if v_date is null or v_time is null then raise exception 'Choose a date and time.'; end if;
  if to_char(v_time, 'HH24:MI') not in ('09:00', '11:00', '13:00', '15:00', '17:00') then
    raise exception 'That time is not offered.';
  end if;
  if v_date + v_time <= v_now then raise exception 'That time has already passed.'; end if;
  if exists (select 1 from blocked_dates where date = v_date) then
    raise exception 'The studio is closed on that date.';
  end if;

  v_start := extract(hour from v_time)::int * 60 + extract(minute from v_time)::int;
  v_len := round(v_pkg.hours * 60)::int + case when 'extra-hour' = any(v_addons) then 60 else 0 end;
  if v_start + v_len > 21 * 60 then
    raise exception 'That session would end after closing (9:00 PM). Please pick an earlier time.';
  end if;

  if exists (
    select 1
      from bookings b
      join packages bp on bp.id = b.package_id
     where b.session_date = v_date
       and b.status <> 'Cancelled'
       and (extract(hour from b.session_time)::int * 60 + extract(minute from b.session_time)::int) < v_start + v_len
       and v_start < (extract(hour from b.session_time)::int * 60 + extract(minute from b.session_time)::int)
                     + round(bp.hours * 60)::int
                     + case when exists (select 1 from booking_addons a where a.booking_id = b.id and a.addon_id = 'extra-hour') then 60 else 0 end
  ) then
    raise exception 'Sorry, that time was just booked or overlaps another session. Please pick another time.';
  end if;

  for v_item in
    select e.*, (x->>'qty')::int as want
      from jsonb_array_elements(coalesce(p->'equipment', '[]'::jsonb)) x
      join equipment e on e.id = x->>'id'
     where (x->>'qty')::int > 0
  loop
    select v_item.stock - coalesce(sum(be.qty), 0) into v_free
      from booking_equipment be join bookings b on b.id = be.booking_id
     where be.equipment_id = v_item.id and b.session_date = v_date and b.status <> 'Cancelled';
    if v_item.want > v_free then
      raise exception 'Only % × % left on that date.', greatest(v_free, 0), v_item.name;
    end if;
  end loop;

  v_total := v_pkg.price
    + coalesce((select sum(price) from addons where id = any(v_addons)), 0)
    + coalesce((select sum(e.price * (x->>'qty')::int)
                  from jsonb_array_elements(coalesce(p->'equipment', '[]'::jsonb)) x
                  join equipment e on e.id = x->>'id'
                 where (x->>'qty')::int > 0), 0);

  insert into bookings (user_id, name, email, phone, category_id, package_id, session_date, session_time,
                        notes, moodboard, total)
  values (auth.uid(), trim(p->>'name'), trim(p->>'email'), trim(p->>'phone'),
          nullif(p->>'category', ''), v_pkg.id, v_date, v_time,
          coalesce(p->>'notes', ''),
          coalesce(array(select jsonb_array_elements_text(coalesce(p->'moodboard', '[]'::jsonb))), '{}'),
          v_total)
  returning id into v_id;

  insert into booking_addons (booking_id, addon_id, price)
  select v_id, a.id, a.price from addons a where a.id = any(v_addons);

  insert into booking_equipment (booking_id, equipment_id, qty, price)
  select v_id, e.id, (x->>'qty')::int, e.price
    from jsonb_array_elements(coalesce(p->'equipment', '[]'::jsonb)) x
    join equipment e on e.id = x->>'id'
   where (x->>'qty')::int > 0;

  return v_id;
end;
$$;
grant execute on function create_booking(jsonb) to anon, authenticated;

-- The booking id is a long random code, so knowing it is what lets a guest
-- see their confirmation page and pay the (demo) deposit.
create or replace function get_booking(p_id uuid) returns jsonb
language sql security definer set search_path = public stable as $$
  select to_jsonb(b) || jsonb_build_object(
           'addons', coalesce((select jsonb_agg(a.addon_id) from booking_addons a where a.booking_id = b.id), '[]'::jsonb),
           'equipment', coalesce((select jsonb_agg(jsonb_build_object('id', e.equipment_id, 'qty', e.qty))
                                    from booking_equipment e where e.booking_id = b.id), '[]'::jsonb))
    from bookings b where b.id = p_id;
$$;
grant execute on function get_booking(uuid) to anon, authenticated;

create or replace function pay_deposit(p_id uuid) returns void
language sql security definer set search_path = public as $$
  update bookings set deposit_paid = true where id = p_id and status <> 'Cancelled';
$$;
grant execute on function pay_deposit(uuid) to anon, authenticated;

-- Bookings can only be created through create_booking (so every rule runs)
-- and customers can only cancel, not edit, their own pending bookings.
drop policy if exists "create booking" on bookings;
drop policy if exists "booking lines insert" on booking_addons;
drop policy if exists "booking gear insert" on booking_equipment;
drop policy if exists "cancel own pending" on bookings;

create or replace function cancel_my_booking(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'Cancelled'
   where id = p_id and user_id = auth.uid() and status = 'Pending';
  if not found then raise exception 'Only your own pending bookings can be cancelled.'; end if;
end;
$$;
grant execute on function cancel_my_booking(uuid) to authenticated;

-- 4. Private photo storage for client galleries ---------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('galleries', 'galleries', false, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

drop policy if exists "optics admin upload" on storage.objects;
drop policy if exists "optics admin delete" on storage.objects;
drop policy if exists "optics read own gallery" on storage.objects;
create policy "optics admin upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'galleries' and public.is_admin());
create policy "optics admin delete" on storage.objects for delete to authenticated
  using (bucket_id = 'galleries' and public.is_admin());
create policy "optics read own gallery" on storage.objects for select to authenticated
  using (bucket_id = 'galleries' and (public.is_admin() or exists (
    select 1 from public.client_galleries g
     where g.id::text = (storage.foldername(name))[1] and g.user_id = auth.uid())));

