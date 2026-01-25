-- Table pour les permissions d'outils par client
CREATE TABLE IF NOT EXISTS public.client_tool_permissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  tool_code TEXT NOT NULL,
  allowed BOOLEAN NOT NULL DEFAULT true,
  rate_limit_per_hour INTEGER DEFAULT 100,
  rate_limit_per_day INTEGER DEFAULT 1000,
  config_override JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(client_id, tool_code)
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_client_tool_permissions_client_id ON public.client_tool_permissions(client_id);
CREATE INDEX IF NOT EXISTS idx_client_tool_permissions_tool_code ON public.client_tool_permissions(tool_code);

-- RLS
ALTER TABLE public.client_tool_permissions ENABLE ROW LEVEL SECURITY;

-- Admins peuvent tout gérer (via user_roles)
CREATE POLICY "Admins can manage tool permissions" ON public.client_tool_permissions
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Clients peuvent voir leurs permissions
CREATE POLICY "Clients can view their tool permissions" ON public.client_tool_permissions
  FOR SELECT USING (
    client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid())
  );

-- Table d'audit pour les appels d'outils
CREATE TABLE IF NOT EXISTS public.tool_gateway_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL,
  api_key_id UUID,
  deployment_id UUID,
  tool_code TEXT NOT NULL,
  action TEXT,
  params_hash TEXT,
  request_origin TEXT,
  response_status INTEGER,
  response_summary TEXT,
  duration_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index pour recherches et analytics
CREATE INDEX IF NOT EXISTS idx_tool_gateway_logs_client_id ON public.tool_gateway_logs(client_id);
CREATE INDEX IF NOT EXISTS idx_tool_gateway_logs_created_at ON public.tool_gateway_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tool_gateway_logs_tool_code ON public.tool_gateway_logs(tool_code);

-- RLS
ALTER TABLE public.tool_gateway_logs ENABLE ROW LEVEL SECURITY;

-- Admins peuvent tout voir
CREATE POLICY "Admins can view all tool logs" ON public.tool_gateway_logs
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Clients peuvent voir leurs logs
CREATE POLICY "Clients can view their tool logs" ON public.tool_gateway_logs
  FOR SELECT USING (
    client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid())
  );

-- Table de rate limiting (compteurs en temps réel)
CREATE TABLE IF NOT EXISTS public.tool_rate_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL,
  tool_code TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  window_type TEXT NOT NULL CHECK (window_type IN ('hour', 'day')),
  request_count INTEGER NOT NULL DEFAULT 1,
  UNIQUE(client_id, tool_code, window_start, window_type)
);

CREATE INDEX IF NOT EXISTS idx_tool_rate_limits_lookup ON public.tool_rate_limits(client_id, tool_code, window_start, window_type);

-- RLS - Service role only pour cette table (gérée par edge functions)
ALTER TABLE public.tool_rate_limits ENABLE ROW LEVEL SECURITY;

-- Seuls les admins peuvent voir
CREATE POLICY "Admins can view rate limits" ON public.tool_rate_limits
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Trigger pour updated_at sur permissions
CREATE TRIGGER update_client_tool_permissions_updated_at
  BEFORE UPDATE ON public.client_tool_permissions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

COMMENT ON TABLE public.client_tool_permissions IS 'Permissions granulaires pour accès aux outils centraux par les agents déployés';
COMMENT ON TABLE public.tool_gateway_logs IS 'Audit trail de tous les appels d outils via la gateway';
COMMENT ON TABLE public.tool_rate_limits IS 'Compteurs de rate limiting par client et outil';