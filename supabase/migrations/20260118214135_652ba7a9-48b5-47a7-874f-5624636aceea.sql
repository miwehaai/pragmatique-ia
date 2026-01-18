-- Table pour tracer les opérations des agents IA (interne et client)
CREATE TABLE public.agent_operations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id UUID REFERENCES public.agents(id) ON DELETE CASCADE,
  deployment_id UUID REFERENCES public.agent_deployments(id) ON DELETE CASCADE,
  crew_id UUID REFERENCES public.crews(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  
  -- Type d'opération
  operation_type TEXT NOT NULL CHECK (operation_type IN ('chat', 'task', 'crew_execution', 'tool_call', 'error', 'startup', 'shutdown', 'heartbeat')),
  
  -- Statut
  status TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed', 'timeout', 'cancelled')),
  
  -- Contexte de l'opération
  input_data JSONB,
  output_data JSONB,
  error_message TEXT,
  error_stack TEXT,
  
  -- Métriques
  duration_ms INTEGER,
  tokens_used INTEGER,
  tokens_input INTEGER,
  tokens_output INTEGER,
  
  -- Métadonnées
  model_used TEXT,
  tool_name TEXT,
  endpoint_called TEXT,
  ip_address TEXT,
  user_agent TEXT,
  
  -- Timestamps
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index pour les requêtes fréquentes
CREATE INDEX idx_agent_operations_agent_id ON public.agent_operations(agent_id);
CREATE INDEX idx_agent_operations_client_id ON public.agent_operations(client_id);
CREATE INDEX idx_agent_operations_deployment_id ON public.agent_operations(deployment_id);
CREATE INDEX idx_agent_operations_status ON public.agent_operations(status);
CREATE INDEX idx_agent_operations_created_at ON public.agent_operations(created_at DESC);
CREATE INDEX idx_agent_operations_operation_type ON public.agent_operations(operation_type);

-- Table pour le statut en temps réel des agents
CREATE TABLE public.agent_status (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id UUID REFERENCES public.agents(id) ON DELETE CASCADE,
  deployment_id UUID REFERENCES public.agent_deployments(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  
  -- Statut
  status TEXT NOT NULL DEFAULT 'unknown' CHECK (status IN ('online', 'offline', 'error', 'starting', 'stopping', 'unknown')),
  last_heartbeat TIMESTAMPTZ,
  last_error TEXT,
  last_error_at TIMESTAMPTZ,
  
  -- Métriques temps réel
  current_load INTEGER DEFAULT 0,
  total_requests_today INTEGER DEFAULT 0,
  avg_response_time_ms INTEGER,
  error_rate_percent DECIMAL(5,2) DEFAULT 0,
  
  -- Config
  endpoint_url TEXT,
  server_type TEXT CHECK (server_type IN ('serveur_client', 'serveur_aipartners')),
  
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  
  UNIQUE(agent_id),
  UNIQUE(deployment_id)
);

CREATE INDEX idx_agent_status_client_id ON public.agent_status(client_id);
CREATE INDEX idx_agent_status_status ON public.agent_status(status);

-- Enable RLS
ALTER TABLE public.agent_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_status ENABLE ROW LEVEL SECURITY;

-- Policies pour admin (accès complet via has_role RPC)
CREATE POLICY "Admin full access to agent operations"
  ON public.agent_operations FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin')
  );

CREATE POLICY "Admin full access to agent status"
  ON public.agent_status FOR ALL
  USING (
    public.has_role(auth.uid(), 'admin')
  );

-- Policies pour clients (accès uniquement à leurs agents)
CREATE POLICY "Clients can view their agent operations"
  ON public.agent_operations FOR SELECT
  USING (
    client_id IN (
      SELECT client_id FROM public.utilisateurs_client
      WHERE user_id = auth.uid()
    )
  );

CREATE POLICY "Clients can view their agent status"
  ON public.agent_status FOR SELECT
  USING (
    client_id IN (
      SELECT client_id FROM public.utilisateurs_client
      WHERE user_id = auth.uid()
    )
  );

-- Fonction pour mettre à jour le statut agent automatiquement
CREATE OR REPLACE FUNCTION public.update_agent_status_on_operation()
RETURNS TRIGGER AS $$
BEGIN
  -- Mise à jour ou création du statut
  INSERT INTO public.agent_status (agent_id, deployment_id, client_id, status, last_heartbeat, updated_at)
  VALUES (
    NEW.agent_id,
    NEW.deployment_id,
    NEW.client_id,
    CASE 
      WHEN NEW.status = 'failed' THEN 'error'
      WHEN NEW.operation_type = 'startup' THEN 'online'
      WHEN NEW.operation_type = 'shutdown' THEN 'offline'
      ELSE 'online'
    END,
    now(),
    now()
  )
  ON CONFLICT (agent_id) 
  DO UPDATE SET
    status = CASE 
      WHEN NEW.status = 'failed' THEN 'error'
      WHEN NEW.operation_type = 'startup' THEN 'online'
      WHEN NEW.operation_type = 'shutdown' THEN 'offline'
      ELSE 'online'
    END,
    last_heartbeat = now(),
    last_error = CASE WHEN NEW.status = 'failed' THEN NEW.error_message ELSE agent_status.last_error END,
    last_error_at = CASE WHEN NEW.status = 'failed' THEN now() ELSE agent_status.last_error_at END,
    updated_at = now();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER trigger_update_agent_status
  AFTER INSERT ON public.agent_operations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_agent_status_on_operation();

-- Enable realtime pour le monitoring live
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_operations;
ALTER PUBLICATION supabase_realtime ADD TABLE public.agent_status;