ALTER TABLE public.plans ADD COLUMN IF NOT EXISTS amount_paise integer, ADD COLUMN IF NOT EXISTS monthly_tests integer, ADD COLUMN IF NOT EXISTS monthly_classes integer;
INSERT INTO public.plans (id,name,description,amount_paise,monthly_tests,monthly_classes) VALUES ('silver','Silver','5 tests and 5 AI classes per calendar month',5000,5,5),('gold','Gold','15 tests and 15 AI classes per calendar month',10000,15,15),('platinum','Platinum','30 tests and 30 AI classes per calendar month',15000,30,30) ON CONFLICT (id) DO UPDATE SET name=excluded.name,description=excluded.description,amount_paise=excluded.amount_paise,monthly_tests=excluded.monthly_tests,monthly_classes=excluded.monthly_classes;
UPDATE public.plans SET monthly_tests=CASE WHEN id='free' THEN 2 WHEN id='student' THEN 5 ELSE 30 END,monthly_classes=CASE WHEN id='free' THEN 2 WHEN id='student' THEN 5 ELSE 30 END WHERE id NOT IN ('silver','gold','platinum');
ALTER TABLE public.subscriptions ADD COLUMN IF NOT EXISTS payment_environment text;
UPDATE public.subscriptions SET payment_environment='sandbox' WHERE reason='paddle' AND payment_environment IS NULL;
CREATE TABLE public.learning_usage (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid NOT NULL,kind text NOT NULL CHECK (kind IN ('tests','classes')),environment text NOT NULL CHECK (environment IN ('sandbox','live')),status text NOT NULL DEFAULT 'reserved' CHECK (status IN ('reserved','completed')),created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.learning_usage TO authenticated;
GRANT ALL ON public.learning_usage TO service_role;
ALTER TABLE public.learning_usage ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Learners read own usage" ON public.learning_usage FOR SELECT TO authenticated USING (auth.uid()=user_id);
CREATE INDEX learning_usage_month_idx ON public.learning_usage(user_id,environment,kind,created_at);
ALTER TABLE public.upi_payment_submissions DROP CONSTRAINT upi_payment_submissions_tier_check;
ALTER TABLE public.upi_payment_submissions ADD CONSTRAINT upi_payment_submissions_tier_check CHECK (tier IN ('student','organization','silver','gold','platinum'));
ALTER TABLE public.upi_payment_submissions DROP CONSTRAINT upi_plan_amount;
ALTER TABLE public.upi_payment_submissions ADD CONSTRAINT upi_plan_amount CHECK ((tier IN ('student','silver') AND amount_paise=5000) OR (tier='gold' AND amount_paise=10000) OR (tier='platinum' AND amount_paise=15000) OR (tier='organization' AND amount_paise=100000));
CREATE OR REPLACE FUNCTION public.reserve_learning_usage(p_user_id uuid,p_kind text,p_environment text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_plan text; v_limit integer; v_used integer; v_id uuid;
BEGIN
IF p_kind NOT IN ('tests','classes') OR p_environment NOT IN ('sandbox','live') THEN RAISE EXCEPTION 'Invalid usage request'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(p_user_id::text || p_environment,0));
SELECT plan INTO v_plan FROM public.subscriptions WHERE user_id=p_user_id AND status='active' AND plan<>'free' AND (expires_at IS NULL OR expires_at>now()) AND (payment_environment IS NULL OR payment_environment=p_environment) ORDER BY started_at DESC,created_at DESC LIMIT 1;
SELECT CASE WHEN p_kind='tests' THEN monthly_tests ELSE monthly_classes END INTO v_limit FROM public.plans WHERE id=coalesce(v_plan,'free');
v_limit:=coalesce(v_limit,2);
SELECT count(*) INTO v_used FROM public.learning_usage WHERE user_id=p_user_id AND kind=p_kind AND environment=p_environment AND created_at >= date_trunc('month',now() AT TIME ZONE 'UTC') AT TIME ZONE 'UTC' AND (status='completed' OR created_at>now()-interval '15 minutes');
IF v_used>=v_limit THEN RAISE EXCEPTION 'Monthly % limit reached (%). Choose a higher tier or wait for next month.',p_kind,v_limit; END IF;
INSERT INTO public.learning_usage(user_id,kind,environment) VALUES(p_user_id,p_kind,p_environment) RETURNING id INTO v_id;
RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.reserve_learning_usage(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_learning_usage(uuid,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.grant_managed_payment(p_order_id uuid,p_transaction_id text,p_environment text) RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_order public.billing_orders%ROWTYPE; v_until timestamptz; v_current public.subscriptions%ROWTYPE;
BEGIN
IF p_environment NOT IN ('sandbox','live') THEN RAISE EXCEPTION 'Invalid environment'; END IF;
SELECT * INTO v_order FROM public.billing_orders WHERE id=p_order_id AND paddle_transaction_id=p_transaction_id AND mode=p_environment FOR UPDATE;
IF NOT FOUND THEN RAISE EXCEPTION 'Order not found'; END IF;
PERFORM pg_advisory_xact_lock(hashtextextended(v_order.user_id::text || p_environment,0));
SELECT expires_at INTO v_until FROM public.subscriptions WHERE user_id=v_order.user_id AND reason='managed_paddle' AND note=p_transaction_id;
IF FOUND THEN RETURN v_until; END IF;
SELECT * INTO v_current FROM public.subscriptions WHERE user_id=v_order.user_id AND status='active' AND plan<>'free' AND (expires_at IS NULL OR expires_at>now()) AND (payment_environment IS NULL OR payment_environment=p_environment) ORDER BY started_at DESC,created_at DESC LIMIT 1;
v_until:=now()+interval '30 days';
IF v_current.plan=v_order.tier AND v_current.expires_at>now() THEN v_until:=v_current.expires_at+interval '30 days'; END IF;
UPDATE public.subscriptions SET status='superseded',updated_at=now() WHERE user_id=v_order.user_id AND status='active' AND plan<>'free' AND (payment_environment IS NULL OR payment_environment=p_environment);
INSERT INTO public.subscriptions(user_id,plan,status,expires_at,reason,note,payment_environment) VALUES(v_order.user_id,v_order.tier,'active',v_until,'managed_paddle',p_transaction_id,p_environment);
UPDATE public.billing_orders SET status='paid',paid_at=coalesce(paid_at,now()),updated_at=now() WHERE id=v_order.id;
RETURN v_until;
END $$;
REVOKE ALL ON FUNCTION public.grant_managed_payment(uuid,text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.grant_managed_payment(uuid,text,text) TO service_role;