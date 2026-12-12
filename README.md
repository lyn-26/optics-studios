# Optics Studios

A photography studio web app for MIS325: learn the studio's styles, take a style
quiz, browse the portfolio, build a package with live pricing, book an open time
slot, and manage everything from a client portal and an admin dashboard.

- **Live app:** https://optics-studios.vercel.app/
- **Built with:** Next.js, Supabase (database, login, photo storage), hosted on Vercel

## Test accounts

| Role     | Email              | Password  |
|----------|--------------------|-----------|
| Customer | client@optics.test | client123 |
| Admin    | admin@optics.test  | admin123  |

## Use cases

1. **Browse the portfolio:** `/gallery` filters by event and by style, with a lightbox showing the story, lens and lighting.
2. **Book a session:** `/book` has a live calendar. Booked times, overlapping sessions, sessions that would run past 9 PM and closed dates can't be chosen. Ends on a confirmation page with a "Pay deposit" button (demo only, no real payment).
3. **Add-ons and equipment:** the price updates live as you choose add-ons and gear. Equipment stock is tracked per date.
4. **Returning client:** `/portal` shows upcoming and past bookings, plus private galleries with favorite and download. Guests who later sign up with the same email see their earlier bookings.
5. **Admin:** `/admin` confirms, completes, cancels and restores bookings; blocks dates; edits prices and stock; creates client galleries and uploads photos (compressed to WebP, stored privately).

Extras: `/quiz` (find your style), `/styles` (style guide), `/expect` (what to
expect per session type), `/equipment` (rental stock by date), and a mood board
upload when booking.

## How the data flows

| Table | Holds |
|---|---|
| `profiles` | Each account's name, phone, email and role (customer or admin) |
| `categories`, `photos` | Portfolio categories and photos |
| `packages`, `addons`, `equipment` | What can be booked, with prices and equipment stock |
| `bookings`, `booking_addons`, `booking_equipment` | Each booking and what was chosen, at the price paid |
| `blocked_dates` | Days the studio is closed |
| `client_galleries`, `gallery_photos` | Private galleries and their photos (files in the private `galleries` storage bucket) |

Bookings are created only through the `create_booking` database function, which
re-checks every rule (overlaps, closing time, closed dates, equipment stock) and
calculates the price on the server. Row Level Security means customers only see
their own bookings and galleries; only admins can change prices, dates and
statuses.

## Run it locally

```
npm install
npm run dev
```

Open http://localhost:3001.

## Set up a new Supabase project

1. In the Supabase SQL Editor, run [`supabase/schema.sql`](supabase/schema.sql), then [`supabase/setup.sql`](supabase/setup.sql). The second file adds the booking rules, photo storage, sample data and the two test accounts.
2. In **Authentication → Sign In / Providers → Email**, turn off **Confirm email**.
3. Put the project URL and publishable key in `.env.local` (see `lib/supabase.js`).

`setup.sql` is generated from `lib/seed.js` by `node scripts/make-setup-sql.mjs`.

Made for MIS325.
