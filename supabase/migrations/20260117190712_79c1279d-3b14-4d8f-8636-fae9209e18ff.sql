-- Drop existing agent_deployments table and recreate with full config copy
DROP TABLE IF EXISTS public.agent_deployments CASCADE;

-- Create enhanced agent_deployments table with full configuration copy
CREATE TABLE public.agent_deployments (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  
  -- Source reference
  source_agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE RESTRICT,
  source_version VARCHAR(50),
  
  -- Deployment target
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
  
  -- Full agent configuration copy (snapshot)
  nom VARCHAR(255) NOT NULL,
  prenom VARCHAR(100),
  description TEXT,
  mission TEXT,
  instructions TEXT,
  limites TEXT,
  sources_donnees TEXT,
  role_crewai TEXT,
  goal_crewai TEXT,
  backstory_crewai TEXT,
  tools_crewai JSONB,
  config_crewai JSONB,
  allow_delegation BOOLEAN DEFAULT false,
  max_iter INTEGER DEFAULT 25,
  max_rpm INTEGER,
  
  -- Deployment configuration
  endpoint_url TEXT,
  deployment_target VARCHAR(50) DEFAULT 'client_server',
  auth_type VARCHAR(50) DEFAULT 'api_key',
  auth_config JSONB,
  
  -- Status and control
  status VARCHAR(50) DEFAULT 'pending',
  actif BOOLEAN DEFAULT true,
  killswitch_activated BOOLEAN DEFAULT false,
  killswitch_activated_at TIMESTAMPTZ,
  killswitch_reason TEXT,
  
  -- API Key link (for TTL and killswitch)
  api_key_id UUID REFERENCES public.cles_api(id) ON DELETE SET NULL,
  
  -- Sync tracking
  deployed_at TIMESTAMPTZ,
  last_sync_at TIMESTAMPTZ,
  sync_status VARCHAR(50) DEFAULT 'pending',
  sync_error TEXT,
  config_hash VARCHAR(64),
  
  -- Notes
  notes TEXT,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Create index for performance
CREATE INDEX idx_agent_deployments_client ON public.agent_deployments(client_id);
CREATE INDEX idx_agent_deployments_source ON public.agent_deployments(source_agent_id);
CREATE INDEX idx_agent_deployments_status ON public.agent_deployments(status, actif);
CREATE INDEX idx_agent_deployments_api_key ON public.agent_deployments(api_key_id);

-- Enable RLS
ALTER TABLE public.agent_deployments ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Admin full access to agent_deployments"
ON public.agent_deployments
FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

CREATE POLICY "Clients can view their deployments"
ON public.agent_deployments
FOR SELECT
TO authenticated
USING (client_id = get_user_client_id());

-- Function to deploy agent with full config copy
CREATE OR REPLACE FUNCTION public.deploy_agent_to_client(
  p_agent_id UUID,
  p_client_id UUID,
  p_projet_id UUID DEFAULT NULL,
  p_endpoint_url TEXT DEFAULT NULL,
  p_auto_renew_days INTEGER DEFAULT 365
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_agent RECORD;
  v_deployment_id UUID;
  v_api_key TEXT;
  v_api_key_id UUID;
BEGIN
  -- Get source agent
  SELECT * INTO v_agent FROM agents WHERE id = p_agent_id;
  IF v_agent IS NULL THEN
    RAISE EXCEPTION 'Agent not found: %', p_agent_id;
  END IF;
  
  -- Generate API key for this deployment
  v_api_key := 'dep_' || encode(gen_random_bytes(32), 'hex');
  
  -- Create API key with TTL and auto-renewal
  INSERT INTO cles_api (
    cle,
    client_id,
    projet_id,
    date_expiration,
    auto_renew,
    auto_renew_days,
    scope,
    commentaire
  ) VALUES (
    v_api_key,
    p_client_id,
    p_projet_id,
    NOW() + (p_auto_renew_days || ' days')::INTERVAL,
    true,
    p_auto_renew_days,
    'agent_deployment',
    'Auto-generated for agent deployment: ' || v_agent.nom
  ) RETURNING id INTO v_api_key_id;
  
  -- Create deployment with full config copy
  INSERT INTO agent_deployments (
    source_agent_id,
    source_version,
    client_id,
    projet_id,
    nom,
    prenom,
    description,
    mission,
    instructions,
    limites,
    sources_donnees,
    role_crewai,
    goal_crewai,
    backstory_crewai,
    tools_crewai,
    config_crewai,
    allow_delegation,
    max_iter,
    max_rpm,
    endpoint_url,
    api_key_id,
    status,
    deployed_at
  ) VALUES (
    p_agent_id,
    v_agent.version,
    p_client_id,
    p_projet_id,
    v_agent.nom,
    v_agent.prenom,
    v_agent.description,
    v_agent.mission,
    v_agent.instructions,
    v_agent.limites,
    v_agent.sources_donnees,
    v_agent.role_crewai,
    v_agent.goal_crewai,
    v_agent.backstory_crewai,
    v_agent.tools_crewai,
    v_agent.config_crewai,
    v_agent.allow_delegation,
    v_agent.max_iter,
    v_agent.max_rpm,
    p_endpoint_url,
    v_api_key_id,
    'deployed',
    NOW()
  ) RETURNING id INTO v_deployment_id;
  
  RETURN v_deployment_id;
END;
$$;

-- Function to activate killswitch (blocks both deployment and API key)
CREATE OR REPLACE FUNCTION public.activate_deployment_killswitch(
  p_deployment_id UUID,
  p_reason TEXT DEFAULT 'Admin action'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_deployment RECORD;
BEGIN
  -- Get deployment
  SELECT * INTO v_deployment FROM agent_deployments WHERE id = p_deployment_id;
  IF v_deployment IS NULL THEN
    RETURN false;
  END IF;
  
  -- Deactivate deployment
  UPDATE agent_deployments SET
    actif = false,
    killswitch_activated = true,
    killswitch_activated_at = NOW(),
    killswitch_reason = p_reason,
    status = 'killed',
    updated_at = NOW()
  WHERE id = p_deployment_id;
  
  -- Block the associated API key
  IF v_deployment.api_key_id IS NOT NULL THEN
    UPDATE cles_api SET
      active = false,
      bloque_admin = true,
      motif_blocage = 'Killswitch activated: ' || p_reason,
      date_blocage = NOW()
    WHERE id = v_deployment.api_key_id;
  END IF;
  
  RETURN true;
END;
$$;

-- Function to deactivate killswitch
CREATE OR REPLACE FUNCTION public.deactivate_deployment_killswitch(
  p_deployment_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_deployment RECORD;
BEGIN
  -- Get deployment
  SELECT * INTO v_deployment FROM agent_deployments WHERE id = p_deployment_id;
  IF v_deployment IS NULL THEN
    RETURN false;
  END IF;
  
  -- Reactivate deployment
  UPDATE agent_deployments SET
    actif = true,
    killswitch_activated = false,
    status = 'deployed',
    updated_at = NOW()
  WHERE id = p_deployment_id;
  
  -- Unblock the associated API key
  IF v_deployment.api_key_id IS NOT NULL THEN
    UPDATE cles_api SET
      active = true,
      bloque_admin = false,
      motif_blocage = NULL,
      date_blocage = NULL
    WHERE id = v_deployment.api_key_id;
  END IF;
  
  RETURN true;
END;
$$;

-- Function to check deployment validity (used by client server)
CREATE OR REPLACE FUNCTION public.validate_agent_deployment(p_api_key TEXT)
RETURNS TABLE(
  valid BOOLEAN,
  deployment_id UUID,
  agent_config JSONB,
  error_code TEXT,
  expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_key RECORD;
  v_deployment RECORD;
BEGIN
  -- Check API key
  SELECT * INTO v_key FROM cles_api WHERE cle = p_api_key;
  
  IF v_key IS NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::JSONB, 'INVALID_KEY'::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;
  
  IF NOT v_key.active THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::JSONB, 'KEY_INACTIVE'::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;
  
  IF v_key.bloque_admin THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::JSONB, 'KEY_BLOCKED'::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;
  
  IF v_key.date_expiration < NOW() THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::JSONB, 'KEY_EXPIRED'::TEXT, v_key.date_expiration;
    RETURN;
  END IF;
  
  -- Get deployment
  SELECT * INTO v_deployment FROM agent_deployments WHERE api_key_id = v_key.id;
  
  IF v_deployment IS NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::JSONB, 'NO_DEPLOYMENT'::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;
  
  IF NOT v_deployment.actif THEN
    RETURN QUERY SELECT false, v_deployment.id, NULL::JSONB, 'DEPLOYMENT_INACTIVE'::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;
  
  IF v_deployment.killswitch_activated THEN
    RETURN QUERY SELECT false, v_deployment.id, NULL::JSONB, 'KILLSWITCH_ACTIVE'::TEXT, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;
  
  -- Return valid deployment with agent config
  RETURN QUERY SELECT 
    true,
    v_deployment.id,
    jsonb_build_object(
      'nom', v_deployment.nom,
      'prenom', v_deployment.prenom,
      'description', v_deployment.description,
      'mission', v_deployment.mission,
      'instructions', v_deployment.instructions,
      'role_crewai', v_deployment.role_crewai,
      'goal_crewai', v_deployment.goal_crewai,
      'backstory_crewai', v_deployment.backstory_crewai,
      'tools_crewai', v_deployment.tools_crewai,
      'config_crewai', v_deployment.config_crewai,
      'allow_delegation', v_deployment.allow_delegation,
      'max_iter', v_deployment.max_iter,
      'max_rpm', v_deployment.max_rpm
    ),
    NULL::TEXT,
    v_key.date_expiration;
END;
$$;

-- Trigger to update timestamps
CREATE TRIGGER update_agent_deployments_updated_at
  BEFORE UPDATE ON public.agent_deployments
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime for deployments
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_deployments;