-- Migration: Add refund tracking & email confirmation columns to public.shuttle_bookings
-- Existing RLS policies and anonymous access restrictions remain intact.

ALTER TABLE public.shuttle_bookings
  ADD COLUMN IF NOT EXISTS refund_sent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS refunded_at timestamptz,
  ADD COLUMN IF NOT EXISTS refund_note text,
  ADD COLUMN IF NOT EXISTS refund_email_sent_at timestamptz;
