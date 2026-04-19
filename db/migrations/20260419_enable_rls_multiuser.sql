-- Enable Row-Level Security so each user only sees their own data.
-- The `owner` column in `transactions` stores the Supabase auth user UUID (text).
-- Imported rows set owner = auth.uid() via the API; dashboard queries run as the
-- authenticated user so PostgREST enforces the policy automatically.

-- ── transactions ─────────────────────────────────────────────────────────────

ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if re-running this migration
DROP POLICY IF EXISTS "users_own_transactions" ON public.transactions;
DROP POLICY IF EXISTS "service_role_all_transactions" ON public.transactions;

-- Each user can only read/write their own rows
CREATE POLICY "users_own_transactions"
  ON public.transactions
  FOR ALL
  USING  (auth.uid()::text = owner)
  WITH CHECK (auth.uid()::text = owner);

-- ── staging_import ────────────────────────────────────────────────────────────
-- Staging table is only ever touched by the service-role import API, so a simple
-- service-role bypass is sufficient. If you want per-user staging isolation later,
-- add an owner column and a user policy here.

ALTER TABLE public.staging_import ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_role_staging" ON public.staging_import;

-- Service-role key bypasses RLS by default in Supabase; this policy is a no-op
-- safety net for the anon / authenticated roles (they should never touch staging).
CREATE POLICY "no_direct_access_staging"
  ON public.staging_import
  FOR ALL
  USING (false);

-- ── payee_mapping ─────────────────────────────────────────────────────────────
-- Payee mappings are shared (not per-user) so all authenticated users can read.
-- Only the service role (admin) should write.

ALTER TABLE public.payee_mapping ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "authenticated_read_payee_mapping" ON public.payee_mapping;

CREATE POLICY "authenticated_read_payee_mapping"
  ON public.payee_mapping
  FOR SELECT
  USING (auth.role() = 'authenticated');
