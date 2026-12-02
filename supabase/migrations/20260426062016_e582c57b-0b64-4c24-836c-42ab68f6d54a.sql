-- Add M-Pesa tracking columns to orders
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS mpesa_checkout_request_id TEXT,
  ADD COLUMN IF NOT EXISTS mpesa_merchant_request_id TEXT,
  ADD COLUMN IF NOT EXISTS payment_initiated_at TIMESTAMPTZ;

-- Indexes for callback lookup and reconciliation job
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_mpesa_checkout_request_id
  ON public.orders (mpesa_checkout_request_id)
  WHERE mpesa_checkout_request_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_status_initiated
  ON public.orders (status, payment_initiated_at)
  WHERE status IN ('pending', 'processing');