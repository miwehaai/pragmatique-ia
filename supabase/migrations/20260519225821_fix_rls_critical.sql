-- =====================================================================
-- SECURITY HARDENING — Phase 1b
-- Audit findings: C3 (Admin full access USING(true)) + C4 (leads RLS)
--
-- This migration is GENERATED in dry-run. DO NOT apply via `supabase db push`
-- without manual review. Each statement is intentionally idempotent
-- (DROP IF EXISTS + CREATE) so the migration can be replayed safely.
--
-- Tables hardened:
--   public.agents        — was: FOR ALL USING (true)
--   public.crews         — was: FOR ALL USING (true)
--   public.tasks         — was: FOR ALL USING (true)
--   public.crew_members  — was: FOR ALL USING (true)
--   public.executions    — was: FOR ALL USING (true)
--   public.leads         — defensive re-assertion (already admin-only since
--                         20251228200318, but C4 listed it as critical)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Sanity-check: has_role(_user_id uuid, _role app_role) must exist.
-- It was created in 20251228181743. We do not redefine it here; we only
-- fail-fast if it is missing, so the migration cannot silently install
-- broken policies.
-- ---------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'has_role'
  ) THEN
    RAISE EXCEPTION
      'Missing required function public.has_role(uuid, app_role). '
      'Apply migration 20251228181743 first.';
  END IF;
END $$;

-- ---------------------------------------------------------------------
-- Helper: resolve the client_id(s) the current auth user belongs to.
-- SECURITY DEFINER so it can read utilisateurs_client without recursing
-- into RLS. Returns a setof UUID — empty when the caller is not a client
-- user (e.g. anonymous, or an admin who has no client row).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_user_client_ids()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT client_id
  FROM public.utilisateurs_client
  WHERE user_id = auth.uid();
$$;

-- =====================================================================
-- public.agents  — drop lax policy, recreate role-based + ownership
-- =====================================================================
DROP POLICY IF EXISTS "Admin full access on agents" ON public.agents;

CREATE POLICY "Admins manage agents"
  ON public.agents
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Non-admin authenticated users may read agents they created or that are
-- explicitly marked public. Write access stays admin-only.
CREATE POLICY "Users can read own or public agents"
  ON public.agents
  FOR SELECT
  TO authenticated
  USING (
    created_by = auth.uid()
    OR est_public = true
  );

-- =====================================================================
-- public.crews — drop lax policy, scope by client_id
-- =====================================================================
DROP POLICY IF EXISTS "Admin full access on crews" ON public.crews;

CREATE POLICY "Admins manage crews"
  ON public.crews
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

-- Client users can read crews belonging to their client.
CREATE POLICY "Client users can read own crews"
  ON public.crews
  FOR SELECT
  TO authenticated
  USING (
    client_id IN (SELECT public.current_user_client_ids())
  );

-- =====================================================================
-- public.tasks — drop lax policy, gate by parent crew ownership
-- =====================================================================
DROP POLICY IF EXISTS "Admin full access on tasks" ON public.tasks;

CREATE POLICY "Admins manage tasks"
  ON public.tasks
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Client users can read tasks of own crews"
  ON public.tasks
  FOR SELECT
  TO authenticated
  USING (
    crew_id IN (
      SELECT id FROM public.crews
      WHERE client_id IN (SELECT public.current_user_client_ids())
    )
  );

-- =====================================================================
-- public.crew_members — drop lax policy, gate via crew
-- =====================================================================
DROP POLICY IF EXISTS "Admin full access on crew_members" ON public.crew_members;

CREATE POLICY "Admins manage crew_members"
  ON public.crew_members
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Client users can read crew_members of own crews"
  ON public.crew_members
  FOR SELECT
  TO authenticated
  USING (
    crew_id IN (
      SELECT id FROM public.crews
      WHERE client_id IN (SELECT public.current_user_client_ids())
    )
  );

-- =====================================================================
-- public.executions — drop lax policy, gate via crew, allow client insert
-- =====================================================================
DROP POLICY IF EXISTS "Admin full access on executions" ON public.executions;

CREATE POLICY "Admins manage executions"
  ON public.executions
  FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Client users can read executions of own crews"
  ON public.executions
  FOR SELECT
  TO authenticated
  USING (
    crew_id IN (
      SELECT id FROM public.crews
      WHERE client_id IN (SELECT public.current_user_client_ids())
    )
  );

-- Client users may trigger executions for crews they own.
CREATE POLICY "Client users can insert executions for own crews"
  ON public.executions
  FOR INSERT
  TO authenticated
  WITH CHECK (
    crew_id IN (
      SELECT id FROM public.crews
      WHERE client_id IN (SELECT public.current_user_client_ids())
    )
  );

-- =====================================================================
-- public.leads — defensive re-assertion (C4)
-- Already admin-only since 20251228200318, but the audit listed it as
-- critical. We re-assert idempotently so the final state is unambiguous.
-- =====================================================================
DROP POLICY IF EXISTS "Authenticated users can read leads" ON public.leads;
DROP POLICY IF EXISTS "Authenticated users can delete leads" ON public.leads;

-- Public form submission (anonymous + authenticated) — unchanged.
-- Listed here only for visibility; not recreated to avoid duplicate-name errors.
-- See migration 20251228200318 for "Anyone can insert leads".

-- Make sure the read/update/delete paths require admin role.
DROP POLICY IF EXISTS "Admins can read leads" ON public.leads;
CREATE POLICY "Admins can read leads"
  ON public.leads
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can update leads" ON public.leads;
CREATE POLICY "Admins can update leads"
  ON public.leads
  FOR UPDATE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can delete leads" ON public.leads;
CREATE POLICY "Admins can delete leads"
  ON public.leads
  FOR DELETE
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));

-- =====================================================================
-- END
-- Manual validation steps (run as superuser in Supabase SQL editor):
--   1. SELECT polname, polcmd, pg_get_expr(polqual, polrelid) AS using_expr
--      FROM pg_policy
--      WHERE polrelid IN (
--        'public.agents'::regclass, 'public.crews'::regclass,
--        'public.tasks'::regclass,  'public.crew_members'::regclass,
--        'public.executions'::regclass, 'public.leads'::regclass
--      )
--      ORDER BY polrelid, polname;
--      → confirm NO policy still uses `true` as USING expression.
--   2. As an authenticated non-admin client user, attempt SELECT on agents,
--      crews, tasks, crew_members, executions and confirm scoping works.
--   3. As an admin (has_role), confirm full access still works.
-- =====================================================================
