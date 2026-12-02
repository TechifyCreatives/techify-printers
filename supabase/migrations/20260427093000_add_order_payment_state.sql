ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS payment_confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_failed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_failure_reason TEXT,
  ADD COLUMN IF NOT EXISTS checkout_session_id TEXT;

UPDATE public.orders
SET payment_status = CASE
  WHEN mpesa_code IS NOT NULL THEN 'paid'
  WHEN status IN ('paid', 'completed') THEN 'paid'
  WHEN status = 'failed' THEN 'failed'
  WHEN status = 'cancelled' THEN 'cancelled'
  WHEN status = 'processing' THEN 'initiated'
  ELSE 'pending'
END
WHERE payment_status IS NULL
   OR payment_status = ''
   OR payment_status = 'pending';

UPDATE public.orders
SET payment_confirmed_at = COALESCE(payment_confirmed_at, created_at)
WHERE payment_status = 'paid';

UPDATE public.orders
SET payment_failed_at = COALESCE(payment_failed_at, created_at)
WHERE payment_status IN ('failed', 'cancelled', 'timeout');

UPDATE public.orders
SET status = 'processing'
WHERE status = 'paid';

UPDATE public.orders
SET status = 'pending'
WHERE status = 'failed';

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_checkout_session_id
  ON public.orders (checkout_session_id)
  WHERE checkout_session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_payment_status
  ON public.orders (payment_status);

CREATE INDEX IF NOT EXISTS idx_orders_payment_status_status
  ON public.orders (payment_status, status);
