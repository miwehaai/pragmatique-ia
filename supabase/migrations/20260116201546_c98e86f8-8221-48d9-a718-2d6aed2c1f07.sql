-- =============================================
-- PHASE 1: Migration Base de Données
-- Tables sync_logs, agent_deployments + ALTER cles_api
-- =============================================

-- 1.1 Table sync_logs pour tracer les synchronisations
CREATE TABLE public.sync_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES clients(id) ON DELETE CASCADE NOT NULL,
  sync_type text NOT NULL CHECK (sync_type IN ('config', 'agents', 'crews', 'tasks', 'keys', 'full')),
  payload jsonb,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'success', 'failed')),
  response jsonb,
  error_message text,
  created_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

CREATE INDEX idx_sync_logs_client ON sync_logs(client_id);
CREATE INDEX idx_sync_logs_created ON sync_logs(created_at DESC);
CREATE INDEX idx_sync_logs_status ON sync_logs(status);

ALTER TABLE public.sync_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage sync_logs" ON public.sync_logs
  FOR ALL USING (
    EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- 1.2 Table agent_deployments pour suivre l'état de déploiement
CREATE TABLE public.agent_deployments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES agents_ia(id) ON DELETE CASCADE NOT NULL,
  client_id uuid REFERENCES clients(id) ON DELETE CASCADE NOT NULL,
  version_deployed text,
  config_hash text,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'deploying', 'deployed', 'failed', 'outdated')),
  deployed_at timestamptz DEFAULT now(),
  last_sync_at timestamptz,
  sync_error text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(agent_id, client_id)
);

CREATE INDEX idx_agent_deployments_agent ON agent_deployments(agent_id);
CREATE INDEX idx_agent_deployments_client ON agent_deployments(client_id);
CREATE INDEX idx_agent_deployments_status ON agent_deployments(status);

ALTER TABLE public.agent_deployments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage agent_deployments" ON public.agent_deployments
  FOR ALL USING (
    EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Clients can view their agent_deployments" ON public.agent_deployments
  FOR SELECT USING (client_id = public.get_user_client_id());

-- Trigger pour updated_at
CREATE TRIGGER update_agent_deployments_updated_at
  BEFORE UPDATE ON public.agent_deployments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 1.3 Enrichissement table cles_api
ALTER TABLE public.cles_api 
  ADD COLUMN IF NOT EXISTS statut text DEFAULT 'active' CHECK (statut IN ('active', 'suspendue', 'resiliee', 'expiree')),
  ADD COLUMN IF NOT EXISTS agent_id uuid REFERENCES agents_ia(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS crew_id uuid REFERENCES crews_crewai(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS scope text DEFAULT 'full' CHECK (scope IN ('full', 'sandbox', 'readonly', 'agent_only', 'crew_only')),
  ADD COLUMN IF NOT EXISTS rate_limit_rpm integer DEFAULT 60,
  ADD COLUMN IF NOT EXISTS total_requests bigint DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_used_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_cles_api_statut ON cles_api(statut);
CREATE INDEX IF NOT EXISTS idx_cles_api_agent ON cles_api(agent_id);
CREATE INDEX IF NOT EXISTS idx_cles_api_crew ON cles_api(crew_id);

-- 1.4 Table pour rate limiting des clés API
CREATE TABLE public.api_request_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid REFERENCES cles_api(id) ON DELETE CASCADE NOT NULL,
  endpoint text NOT NULL,
  method text NOT NULL,
  status_code integer,
  response_time_ms integer,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX idx_api_request_logs_key ON api_request_logs(api_key_id);
CREATE INDEX idx_api_request_logs_created ON api_request_logs(created_at DESC);

ALTER TABLE public.api_request_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage api_request_logs" ON public.api_request_logs
  FOR ALL USING (
    EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Fonction pour vérifier le rate limit
CREATE OR REPLACE FUNCTION public.check_api_rate_limit(p_api_key_id uuid, p_rate_limit integer)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  request_count integer;
BEGIN
  SELECT COUNT(*) INTO request_count
  FROM api_request_logs
  WHERE api_key_id = p_api_key_id
    AND created_at > now() - interval '1 minute';
  
  RETURN request_count < p_rate_limit;
END;
$$;

-- Fonction pour incrémenter les stats de la clé API
CREATE OR REPLACE FUNCTION public.increment_api_key_usage(p_api_key_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE cles_api
  SET total_requests = COALESCE(total_requests, 0) + 1,
      last_used_at = now()
  WHERE id = p_api_key_id;
END;
$$;