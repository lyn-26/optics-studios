// Builds supabase/setup.sql from the booking rules (setup-rules.sql) plus
// the sample data in lib/seed.js, so the database and the app's content match.
// Run: node scripts/make-setup-sql.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { categories, photos, packages, addons, equipment } from "../lib/seed.js";

const q = (v) => (v === null || v === undefined ? "null" : `'${String(v).replace(/'/g, "''")}'`);
const arr = (a) => `array[${a.map(q).join(", ")}]::text[]`;
const img = (seed, w, h) => `https://picsum.photos/seed/optics-${seed}/${w}/${h}`;
const sid = (n) => `'00000000-0000-4000-8000-${String(n).padStart(12, "0")}'`;

const out = [];
out.push(readFileSync(new URL("../supabase/setup-rules.sql", import.meta.url), "utf8"));
out.push(`
-- 5. Sample catalog (from lib/seed.js) -------------------------------------
insert into categories (id, name, blurb) values
${categories.map((c) => `  (${q(c.id)}, ${q(c.name)}, ${q(c.blurb)})`).join(",\n")}
on conflict (id) do update set name = excluded.name, blurb = excluded.blurb;

insert into packages (id, name, price, hours, images, description, categories) values
${packages.map((p) => `  (${q(p.id)}, ${q(p.name)}, ${p.price}, ${p.hours}, ${p.images}, ${q(p.description)}, ${arr(p.categories)})`).join(",\n")}
on conflict (id) do nothing;

insert into addons (id, name, price, description) values
${addons.map((a) => `  (${q(a.id)}, ${q(a.name)}, ${a.price}, ${q(a.description)})`).join(",\n")}
on conflict (id) do nothing;

insert into equipment (id, name, type, price, stock, description) values
${equipment.map((e) => `  (${q(e.id)}, ${q(e.name)}, ${q(e.type)}, ${e.price}, ${e.stock}, ${q(e.description)})`).join(",\n")}
on conflict (id) do nothing;

-- Portfolio photos. Placeholders for now: replace storage_path with your own photo URLs.
delete from photos;
insert into photos (category_id, style, title, description, storage_path) values
${photos.map((p) => `  (${q(p.category)}, ${q(p.style)}, ${q(p.title)}, ${q(p.description)}, ${q(p.url)})`).join(",\n")};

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
    (${sid(1001)}, v_client, 'Jamie Rivera', 'client@optics.test', '509-555-0142', 'family', 'classic', current_date - 40, '15:00', 'Two kids, ages 4 and 7.', 'Completed', true, 475, now() - interval '60 days'),
    (${sid(1002)}, v_client, 'Jamie Rivera', 'client@optics.test', '509-555-0142', 'headshot', 'mini', current_date + 9, '11:00', 'Need a LinkedIn headshot.', 'Pending', false, 280, now() - interval '2 days'),
    (${sid(1003)}, null, 'Priya & Sam', 'priya@example.com', '509-555-0199', 'engagement', 'signature', current_date + 6, '17:00', 'Golden hour at the arboretum.', 'Confirmed', true, 840, now() - interval '10 days'),
    (${sid(1004)}, null, 'Cascade Bakery', 'hello@cascadebakery.test', '509-555-0177', 'marketing', 'signature', current_date + 6, '09:00', 'Website refresh.', 'Confirmed', false, 690, now() - interval '7 days'),
    (${sid(1005)}, null, 'Marcus Lee', 'marcus@example.com', '509-555-0123', 'graduation', 'classic', current_date + 9, '13:00', '', 'Pending', false, 390, now() - interval '1 day')
  on conflict (id) do nothing;

  insert into booking_addons (booking_id, addon_id, price) values
    (${sid(1001)}, 'dressing', 40), (${sid(1001)}, 'prints', 85),
    (${sid(1002)}, 'rush', 90),
    (${sid(1003)}, 'hmua', 120),
    (${sid(1005)}, 'dressing', 40)
  on conflict do nothing;

  insert into booking_equipment (booking_id, equipment_id, qty, price) values
    (${sid(1002)}, 'ringlight', 1, 15),
    (${sid(1003)}, 'lens-85', 2, 35),
    (${sid(1004)}, 'softbox', 1, 40)
  on conflict do nothing;

  insert into blocked_dates (date, reason) values
    (current_date + 12, 'Studio maintenance'),
    (current_date + 20, 'Photographer away')
  on conflict (date) do nothing;

  insert into client_galleries (id, user_id, booking_id, title, created_at)
  values (${sid(2001)}, v_client, ${sid(1001)}, 'Rivera Family Session', now() - interval '30 days')
  on conflict (id) do nothing;

  if not exists (select 1 from gallery_photos where gallery_id = ${sid(2001)}) then
    insert into gallery_photos (gallery_id, storage_path, favorite) values
${Array.from({ length: 9 }, (_, i) => `      (${sid(2001)}, ${q(img(`rivera-${i}`, 900, i % 2 ? 700 : 1100))}, ${i === 0 || i === 4})`).join(",\n")};
  end if;
end $$;
`);

writeFileSync(new URL("../supabase/setup.sql", import.meta.url), out.join("\n"));
console.log("wrote supabase/setup.sql");
