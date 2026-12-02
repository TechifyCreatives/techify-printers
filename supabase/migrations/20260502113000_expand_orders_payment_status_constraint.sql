DO $$
DECLARE
  constraint_name TEXT;
BEGIN
  FOR constraint_name IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.orders'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%payment_status%'
  LOOP
    EXECUTE format(
      'ALTER TABLE public.orders DROP CONSTRAINT %I',
      constraint_name
    );
  END LOOP;
END $$;

UPDATE public.orders
SET payment_status = CASE
  WHEN payment_status = 'processing' THEN 'initiated'
  WHEN payment_status = 'completed' THEN 'paid'
  ELSE payment_status
END
WHERE payment_status IN ('processing', 'completed');

ALTER TABLE public.orders
  ALTER COLUMN payment_status SET DEFAULT 'pending';

UPDATE public.orders
SET payment_status = 'pending'
WHERE payment_status IS NULL;

ALTER TABLE public.orders
  ALTER COLUMN payment_status SET NOT NULL;

ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_status_check
  CHECK (
    payment_status IN (
      'pending',
      'initiated',
      'paid',
      'failed',
      'cancelled',
      'timeout'
    )
  );
