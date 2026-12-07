CREATE TABLE public.upi_payment_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  tier text NOT NULL CHECK (tier IN ('student', 'organization')),
  amount_paise integer NOT NULL CHECK (amount_paise > 0),
  upi_reference text NOT NULL UNIQUE CHECK (upi_reference ~ '^[A-Z0-9]{6,64}$'),
  payer_note text CHECK (payer_note IS NULL OR char_length(payer_note) <= 200),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason text CHECK (rejection_reason IS NULL OR char_length(rejection_reason) <= 200),
  reviewed_by uuid,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT upi_plan_amount CHECK (
    (tier = 'student' AND amount_paise = 5000)
    OR (tier = 'organization' AND amount_paise = 100000)
  )
);

GRANT SELECT, INSERT ON public.upi_payment_submissions TO authenticated;
GRANT ALL ON public.upi_payment_submissions TO service_role;

ALTER TABLE public.upi_payment_submissions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users read own upi submissions"
ON public.upi_payment_submissions
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "users submit own pending upi payments"
ON public.upi_payment_submissions
FOR INSERT
TO authenticated
WITH CHECK (
  auth.uid() = user_id
  AND status = 'pending'
  AND reviewed_by IS NULL
  AND reviewed_at IS NULL
);

CREATE POLICY "platform payment admins read upi submissions"
ON public.upi_payment_submissions
FOR SELECT
TO authenticated
USING (
  public.has_role(auth.uid(), 'super_admin')
  OR public.has_role(auth.uid(), 'admin')
  OR public.has_role(auth.uid(), 'support_admin')
);

CREATE INDEX upi_payment_submissions_user_created_idx
ON public.upi_payment_submissions (user_id, created_at DESC);

CREATE INDEX upi_payment_submissions_status_created_idx
ON public.upi_payment_submissions (status, created_at DESC);

CREATE TRIGGER upi_payment_submissions_updated_at
BEFORE UPDATE ON public.upi_payment_submissions
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();