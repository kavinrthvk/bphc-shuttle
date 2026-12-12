# BPHC Shuttle

Mobile-first Winter Break shuttle booking web app for **BITS Pilani Hyderabad Campus**, built with React, Vite, Tailwind CSS, and Supabase.

## Features

- **Student Booking (`/`)**: Dynamic routes (`shuttle_routes`), departure date pills from `shuttle_buses`, real bus photo strip with fullscreen lightbox, live seat-dot progress strip via `get_live_bus_stats()`, 2-step UPI booking modal with private payment screenshot upload (`payment-proofs` bucket + `book_seat` RPC), and automatic waitlist flow (`shuttle_waitlist`) when a bus is full.
- **BITS Hyderabad Google Auth**: Public browsing of buses and live seat counts; 1-tap Google OAuth restricted to `@hyderabad.bits-pilani.ac.in` when booking, waitlisting, or opening passes. Non-BITS accounts are signed out with a clear notice.
- **My Boarding Pass (`/pass`)**: Perforated Apple-Wallet-style ticket card showing `VERIFIED`, `PENDING VERIFICATION`, or `REJECTED` status, route code (`BPHC → HYD`), date/time/bus/seat grid, scannable `pass_code` QR code, and driver/plate/gate details.
- **Organizer Admin Portal (`/admin`)**: Restricted to emails present in `admin_users`. Includes 5 mobile-friendly tabs:
  1. **Verification Queue**: Live KPIs, search, temporary signed URL payment screenshot preview modal (`payment-proofs`), 1-tap Approve/Reject (with reopen-bus option when rejecting on a `full` bus), and Add Manual/Offline Booking.
  2. **Buses & Slots**: Live create/edit/pause/duplicate (`+ Add Bus #2`) for every bus field plus multi-photo uploads directly to Supabase Storage (`bus-media`).
  3. **Waitlist**: Grouped by bus slot with 1-click Copy WhatsApp Numbers, Copy Ready Alert Message, and `+ Add Bus #2`.
  4. **Gate Check-In & Export**: Back-camera QR scanner (`html5-qrcode`) with instant verified/duplicate/unverified/wrong-bus alerts, manual Pass Code / BITS ID lookup, Main Gate boarding checklist (`boarded` toggle), CSV download, and WhatsApp manifest copy.
  5. **Settings & Team**: Live editor for UPI ID, UPI QR upload (`bus-media`), Waitlist WhatsApp Group link, Refund Policy, Routes & Drop Stops, and `admin_users` management.

## Environment Setup

Copy `.env.example` to `.env` (`.env` is gitignored):

```bash
cp .env.example .env
```

Fill in your Supabase credentials:

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
# Optional fallback if using legacy anon key:
# VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

The Supabase client reads `VITE_SUPABASE_PUBLISHABLE_KEY` first and automatically falls back to `VITE_SUPABASE_ANON_KEY` if set.

## Local Development

```bash
npm install
npm run dev
```

App runs on `http://localhost:5173`.

## Production Build & Deployment

```bash
npm run build
```

SPA routing redirects for `/pass` and `/admin` are preconfigured for both **Netlify** (`public/_redirects`) and **Vercel** (`vercel.json`). Make sure to add your deployed origin URL (plus `/`, `/pass`, and `/admin`) to Supabase **Authentication → URL Configuration → Redirect URLs** so BITS Google OAuth redirects cleanly.
