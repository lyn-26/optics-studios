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



-- 5. Sample catalog (from lib/seed.js) -------------------------------------
insert into categories (id, name, blurb) values
  ('wedding', 'Wedding', 'Full-day storytelling from getting ready to the last dance.'),
  ('engagement', 'Engagement', 'Relaxed couple sessions on location or in studio.'),
  ('family', 'Family', 'Natural, playful portraits of the people who matter most.'),
  ('graduation', 'Graduation', 'Cap-and-gown portraits around campus or in studio.'),
  ('portrait', 'Portrait', 'Individual portraits for personal milestones.'),
  ('headshot', 'Headshots', 'Clean professional headshots for teams and individuals.'),
  ('product', 'Product', 'Catalog and lifestyle shots for small businesses.'),
  ('marketing', 'Marketing', 'Brand imagery for websites, social media and campaigns.')
on conflict (id) do update set name = excluded.name, blurb = excluded.blurb;

insert into packages (id, name, price, hours, images, description, categories) values
  ('mini', 'Mini Session', 175, 0.5, 15, '30 minutes, one location, 15 edited images. Great for headshots and quick portraits.', array['headshot', 'portrait', 'graduation']::text[]),
  ('classic', 'Classic Session', 350, 1, 40, '1 hour, up to two outfits, 40 edited images and a private online gallery.', array['family', 'engagement', 'graduation', 'portrait', 'product']::text[]),
  ('signature', 'Signature Session', 650, 2, 100, '2 hours, two locations, 100 edited images, styling help and the dressing room included.', array['engagement', 'family', 'marketing', 'product']::text[]),
  ('wedding', 'Wedding Collection', 2400, 8, 500, '8 hours of coverage, second shooter, 500+ edited images and a sneak peek in 72 hours.', array['wedding']::text[])
on conflict (id) do nothing;

insert into addons (id, name, price, description) values
  ('dressing', 'Private dressing room', 40, 'Mirror, steamer and changing space for outfit changes.'),
  ('hmua', 'Hair & makeup artist', 120, 'Professional styling 1 hour before your session.'),
  ('extra-hour', 'Extra hour of coverage', 150, 'More time, more locations, more images.'),
  ('rush', 'Rush editing (72 hours)', 90, 'Your gallery delivered within 3 days.'),
  ('prints', 'Print package', 85, 'Ten 5x7 prints and two 8x10 prints on archival paper.'),
  ('album', 'Heirloom album', 300, '20-page lay-flat linen album.')
on conflict (id) do nothing;

insert into equipment (id, name, type, price, stock, description) values
  ('lens-85', '85mm f/1.4 portrait lens', 'Lens', 35, 2, 'Dreamy background blur for portraits.'),
  ('lens-35', '35mm f/1.4 lens', 'Lens', 30, 1, 'Wide enough for environment, close enough for emotion.'),
  ('lens-70200', '70-200mm f/2.8 zoom', 'Lens', 45, 1, 'Compression and reach for ceremonies and events.'),
  ('softbox', 'Softbox lighting kit', 'Lighting', 40, 2, 'Two strobes with softboxes and stands.'),
  ('ringlight', 'LED ring light', 'Lighting', 15, 3, 'Even, flattering light for headshots and video.'),
  ('backdrop', 'Seamless backdrop set', 'Studio', 25, 2, 'White, grey and black paper with a stand.'),
  ('reflector', '5-in-1 reflector', 'Lighting', 10, 4, 'Bounce, diffuse or block sunlight on location.')
on conflict (id) do nothing;

-- Portfolio photos. Placeholders for now: replace storage_path with your own photo URLs.
delete from photos;
insert into photos (category_id, style, title, description, storage_path) values
  ('wedding', 'light-airy', 'Vineyard vows', 'Late-afternoon ceremony at a Yakima Valley winery.', 'https://picsum.photos/seed/optics-wedding-0/800/1000'),
  ('wedding', 'moody', 'Candlelit reception', 'Evening reception lit only by candles and string lights.', 'https://picsum.photos/seed/optics-wedding-1/800/640'),
  ('wedding', 'documentary', 'Getting ready', 'The quiet hour before the ceremony.', 'https://picsum.photos/seed/optics-wedding-2/800/640'),
  ('wedding', 'editorial', 'Bridal portrait', 'Styled portrait on seamless paper in the studio.', 'https://picsum.photos/seed/optics-wedding-3/800/1000'),
  ('engagement', 'light-airy', 'Palouse sunrise', 'Sunrise session among the rolling hills.', 'https://picsum.photos/seed/optics-engagement-4/800/640'),
  ('engagement', 'moody', 'City lights', 'Downtown at blue hour.', 'https://picsum.photos/seed/optics-engagement-5/800/640'),
  ('engagement', 'documentary', 'Coffee date', 'Their favorite cafe, just as it is.', 'https://picsum.photos/seed/optics-engagement-6/800/1000'),
  ('family', 'light-airy', 'Backyard picnic', 'Three generations on a summer afternoon.', 'https://picsum.photos/seed/optics-family-7/800/640'),
  ('family', 'documentary', 'Sunday morning', 'Pancakes, pajamas and a lot of laughing.', 'https://picsum.photos/seed/optics-family-8/800/640'),
  ('family', 'editorial', 'Studio family portrait', 'Matching neutrals on a warm grey backdrop.', 'https://picsum.photos/seed/optics-family-9/800/1000'),
  ('graduation', 'editorial', 'Class of 2026', 'Cap-and-gown portrait in the studio.', 'https://picsum.photos/seed/optics-graduation-10/800/640'),
  ('graduation', 'light-airy', 'Campus walk', 'Golden hour across the campus mall.', 'https://picsum.photos/seed/optics-graduation-11/800/640'),
  ('portrait', 'moody', 'Window light', 'A single window and a dark room.', 'https://picsum.photos/seed/optics-portrait-12/800/1000'),
  ('portrait', 'editorial', 'Musician portrait', 'Promo portrait for an album release.', 'https://picsum.photos/seed/optics-portrait-13/800/640'),
  ('portrait', 'light-airy', 'Senior portrait', 'Soft field portrait for a high-school senior.', 'https://picsum.photos/seed/optics-portrait-14/800/640'),
  ('headshot', 'editorial', 'Law firm team', 'Consistent headshots for a 12-person team.', 'https://picsum.photos/seed/optics-headshot-15/800/1000'),
  ('headshot', 'editorial', 'Realtor headshot', 'Bright, approachable headshot for listings.', 'https://picsum.photos/seed/optics-headshot-16/800/640'),
  ('product', 'editorial', 'Ceramics catalog', 'Clean catalog shots on white.', 'https://picsum.photos/seed/optics-product-17/800/640'),
  ('product', 'documentary', 'Coffee roaster', 'Lifestyle shots inside a small-batch roastery.', 'https://picsum.photos/seed/optics-product-18/800/1000'),
  ('marketing', 'documentary', 'Bakery brand day', 'Behind the counter for a local bakery''s website.', 'https://picsum.photos/seed/optics-marketing-19/800/640'),
  ('marketing', 'moody', 'Cocktail menu', 'Moody bar shots for a seasonal menu.', 'https://picsum.photos/seed/optics-marketing-20/800/640'),
  ('marketing', 'light-airy', 'Boutique launch', 'Spring collection for a clothing boutique.', 'https://picsum.photos/seed/optics-marketing-21/800/1000'),
  ('family', 'moody', 'Newborn at home', 'Soft evening light in the nursery.', 'https://picsum.photos/seed/optics-family-22/800/640'),
  ('engagement', 'editorial', 'Studio engagement', 'Classic posed portraits for save-the-dates.', 'https://picsum.photos/seed/optics-engagement-23/800/640');

-- 6. Test accounts (customer + admin) ---------------------------------------
create or replace function pg_temp.make_test_user(p_email text, p_password text, p_name text, p_phone text)
returns uuid language plpgsql as $$
declare v_id uuid;
begin
  select id into v_id from auth.users where email = p_email;
  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
                            raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
                            confirmation_token, recovery_token, email_change_token_new, email_change,
                            email_change_token_current, phone_change, phone_change_token, reauthentication_token)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', p_email,
            extensions.crypt(p_password, extensions.gen_salt('bf')), now(),
            '{"provider":"email","providers":["email"]}'::jsonb,
            jsonb_build_object('full_name', p_name, 'phone', p_phone),
            now(), now(), '', '', '', '', '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text,
            jsonb_build_object('sub', v_id::text, 'email', p_email, 'email_verified', true),
            'email', now(), now(), now());
  end if;
  return v_id;
end;
$$;

select pg_temp.make_test_user('admin@optics.test', 'admin123', 'Studio Admin', '509-555-0100');
select pg_temp.make_test_user('client@optics.test', 'client123', 'Jamie Rivera', '509-555-0142');
update profiles set role = 'admin' where email = 'admin@optics.test';

-- 7. Sample bookings, closed dates and a client gallery ---------------------
-- Dates are relative to the day you run this, so they're always current.
do $$
declare v_client uuid := (select id from auth.users where email = 'client@optics.test');
begin
  insert into bookings (id, user_id, name, email, phone, category_id, package_id, session_date, session_time, notes, status, deposit_paid, total, created_at) values
    ('00000000-0000-4000-8000-000000001001', v_client, 'Jamie Rivera', 'client@optics.test', '509-555-0142', 'family', 'classic', current_date - 40, '15:00', 'Two kids, ages 4 and 7.', 'Completed', true, 475, now() - interval '60 days'),
    ('00000000-0000-4000-8000-000000001002', v_client, 'Jamie Rivera', 'client@optics.test', '509-555-0142', 'headshot', 'mini', current_date + 9, '11:00', 'Need a LinkedIn headshot.', 'Pending', false, 280, now() - interval '2 days'),
    ('00000000-0000-4000-8000-000000001003', null, 'Priya & Sam', 'priya@example.com', '509-555-0199', 'engagement', 'signature', current_date + 6, '17:00', 'Golden hour at the arboretum.', 'Confirmed', true, 840, now() - interval '10 days'),
    ('00000000-0000-4000-8000-000000001004', null, 'Cascade Bakery', 'hello@cascadebakery.test', '509-555-0177', 'marketing', 'signature', current_date + 6, '09:00', 'Website refresh.', 'Confirmed', false, 690, now() - interval '7 days'),
    ('00000000-0000-4000-8000-000000001005', null, 'Marcus Lee', 'marcus@example.com', '509-555-0123', 'graduation', 'classic', current_date + 9, '13:00', '', 'Pending', false, 390, now() - interval '1 day')
  on conflict (id) do nothing;

  insert into booking_addons (booking_id, addon_id, price) values
    ('00000000-0000-4000-8000-000000001001', 'dressing', 40), ('00000000-0000-4000-8000-000000001001', 'prints', 85),
    ('00000000-0000-4000-8000-000000001002', 'rush', 90),
    ('00000000-0000-4000-8000-000000001003', 'hmua', 120),
    ('00000000-0000-4000-8000-000000001005', 'dressing', 40)
  on conflict do nothing;

  insert into booking_equipment (booking_id, equipment_id, qty, price) values
    ('00000000-0000-4000-8000-000000001002', 'ringlight', 1, 15),
    ('00000000-0000-4000-8000-000000001003', 'lens-85', 2, 35),
    ('00000000-0000-4000-8000-000000001004', 'softbox', 1, 40)
  on conflict do nothing;

  insert into blocked_dates (date, reason) values
    (current_date + 12, 'Studio maintenance'),
    (current_date + 20, 'Photographer away')
  on conflict (date) do nothing;

  insert into client_galleries (id, user_id, booking_id, title, created_at)
  values ('00000000-0000-4000-8000-000000002001', v_client, '00000000-0000-4000-8000-000000001001', 'Rivera Family Session', now() - interval '30 days')
  on conflict (id) do nothing;

  if not exists (select 1 from gallery_photos where gallery_id = '00000000-0000-4000-8000-000000002001') then
    insert into gallery_photos (gallery_id, storage_path, favorite) values
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-0/900/1100', true),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-1/900/700', false),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-2/900/1100', false),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-3/900/700', false),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-4/900/1100', true),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-5/900/700', false),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-6/900/1100', false),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-7/900/700', false),
      ('00000000-0000-4000-8000-000000002001', 'https://picsum.photos/seed/optics-rivera-8/900/1100', false);
  end if;
end $$;
