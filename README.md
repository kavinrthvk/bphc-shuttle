# BPHC Shuttle

Mobile-first Winter Break shuttle booking web app for **BITS Pilani Hyderabad Campus**, built with React, Vite, Tailwind CSS, Supabase, and Vercel Serverless Functions.

## Features

- **Student Booking (`/`)**: Clean single-column booking flow with dynamic routes (`shuttle_routes`), departure date pills (`shuttle_buses`), bus photos + fullscreen lightbox, live seat-dot strip (`get_live_bus_stats()`), 2-step UPI booking modal with private payment screenshot upload (`payment-proofs` bucket + `book_seat` RPC), warm post-booking Gate Coordinator confirmation note, and automatic waitlist flow (`shuttle_waitlist`).
- **Floating Bottom Nav + Support (`/support`)**: Frosted floating 3-tab pill nav (`Bookings`, `My Ticket`, `Support`) on `/`, `/pass`, and `/support` (hidden on `/admin`). `/support` shows the campus organizer contact cards (`support_contacts`), boarding & refund policy, and 5 quick FAQs.
- **My Boarding Pass (`/pass`)**: Perforated Apple-Wallet-style ticket card with `VERIFIED` / `PENDING VERIFICATION` / `REJECTED` badges, `"Verified by [name]"` stamp, verified-only **"Join Bus WhatsApp Group →"** button, scannable `pass_code` QR code (always in a crisp white padded square), driver/plate details, and per-bus/default Main Gate Coordinator contact card.
- **Automatic Light & Warm Obsidian Dark Mode**: Follows OS `prefers-color-scheme` by default with a top-bar sun/moon override saved in `localStorage`.
- **Organizer Admin Portal (`/admin`)**: Role-based access (`owner`, `ops`, `gate`) via `admin_users.role` and `get_admin_role()`:
  1. **Verification Queue (`owner`, `ops`)**: KPIs, signed-URL payment screenshot preview modal, selectable `"Verifying as"` identity, 1-tap Approve/Reject with automatic Verified/Rejected emails via `/api/send-status-email`, reopen-bus prompt, and Manual Booking.
  2. **Buses & Slots (`owner`, `ops`)**: Full live bus editor including per-bus WhatsApp Group Link, optional per-bus Gate Coordinator + photo, `+ Add Bus #2`, pause toggle, and multi-photo uploads to `bus-media`.
  3. **Waitlist (`owner`, `ops`)**: Grouped by slot with 1-click Copy WhatsApp Numbers, Copy Ready Alert Message, and `+ Add Bus #2`.
  4. **Gate Check-In (`owner`, `ops`, `gate`)**: Back-camera QR scanner (`html5-qrcode`) and manual check-in calling `mark_boarded(p_pass_code, p_boarded)`.
  5. **Settings & Team (`owner` only)**: UPI ID, QR upload, WhatsApp links, Refund Policy, Support Organizers (`support_contacts`), Default Gate Coordinator, Routes & Drop Stops, and 3-tier `admin_users` management.

## Environment Setup

Copy `.env.example` to `.env` (`.env` is gitignored):

```bash
cp .env.example .env
```

### Frontend (Vite)
```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-supabase-publishable-key>
# Optional fallback:
# VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>
```

### Vercel Serverless Email API (`/api/send-status-email`)
Configure these in **Vercel → Project Settings → Environment Variables** to enable automatic Verified & Rejected emails via Gmail SMTP:
```env
SUPABASE_URL=https://<your-project-ref>.supabase.co
SUPABASE_ANON_KEY=<your-supabase-publishable-or-anon-key>
SMTP_EMAIL=your-gmail-address@gmail.com
SMTP_APP_PASSWORD=<16-char-gmail-app-password>
```
If SMTP env vars are not set yet, approvals and rejections still succeed cleanly and show `(email skipped)`.

## Local Development & Build

```bash
npm install
npm run dev
npm run build
```

[vercel.json](./vercel.json) routes `/api/*` to serverless functions while rewriting `/pass`, `/support`, and `/admin` to `index.html`. Add your deployed origin (`https://<your-site>/**`) to **Supabase → Authentication → URL Configuration → Redirect URLs**.
