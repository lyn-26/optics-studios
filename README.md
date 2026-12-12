# Optics Studios — test version

A photography studio web app for MIS325: learn the studio's styles, take a style
quiz, browse the portfolio, build a package with live pricing, book an open time
slot, and manage everything from a client portal and an admin dashboard.

**This is the test version.** All data (bookings, galleries, accounts) is kept in
the browser's localStorage and starts from sample data in `lib/seed.js`, so it
runs with no backend. The next step is moving the same tables to Supabase using
`supabase/schema.sql`, then deploying to Vercel.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3001.

## Test accounts

| Role     | Email              | Password  |
|----------|--------------------|-----------|
| Customer | client@optics.test | client123 |
| Admin    | admin@optics.test  | admin123  |

"Reset demo data" in the footer puts everything back to the sample data.

## Use cases covered

1. **Browse the portfolio:** `/gallery` filters by event and by style, with a lightbox showing the story, lens and lighting.
2. **Book a session:** `/book` uses a live calendar. Booked times are greyed out and can't be booked twice, and closed dates are blocked. Ends on a confirmation page with a "Pay deposit" button (demo only).
3. **Add-ons and equipment:** the price updates live as you choose add-ons and gear. Equipment stock is tracked per date.
4. **Returning client:** `/portal` shows upcoming and past bookings, plus private galleries with favorite and download.
5. **Admin:** `/admin` confirms and completes bookings, blocks dates, edits prices and stock, creates client galleries and uploads photos (compressed to WebP).

Extras: `/quiz` (find your style), `/styles` (style guide), `/expect` (what to
expect per session type), `/equipment` (rental stock by date), and a mood board
upload when booking.

## Map to Supabase tables

`profiles` · `categories` · `photos` · `packages` · `addons` · `equipment` ·
`bookings` · `booking_addons` · `booking_equipment` · `blocked_dates` ·
`client_galleries` (+ `gallery_photos`). The schema includes Row Level Security,
plus a unique index so the database itself rejects a double booking.
