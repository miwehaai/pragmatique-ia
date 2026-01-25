-- Table pour stocker les snapshots web des clients
CREATE TABLE public.client_web_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  url TEXT NOT NULL,
  snapshot_type TEXT NOT NULL DEFAULT 'scrape',
  content_markdown TEXT,
  content_html TEXT,
  links JSONB DEFAULT '[]'::jsonb,
  metadata JSONB DEFAULT '{}'::jsonb,
  branding JSONB,
  tech_stack JSONB,
  screenshot_url TEXT,
  crawl_depth INTEGER DEFAULT 1,
  pages_count INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT (now() + interval '30 days')
);

-- Index pour recherche rapide
CREATE INDEX idx_client_web_snapshots_client ON public.client_web_snapshots(client_id);
CREATE INDEX idx_client_web_snapshots_url ON public.client_web_snapshots(url);
CREATE INDEX idx_client_web_snapshots_type ON public.client_web_snapshots(snapshot_type);

-- RLS
ALTER TABLE public.client_web_snapshots ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all web snapshots"
  ON public.client_web_snapshots FOR ALL
  USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their own snapshots"
  ON public.client_web_snapshots FOR SELECT
  USING (client_id = get_user_client_id());

-- Trigger update
CREATE TRIGGER update_client_web_snapshots_updated_at
  BEFORE UPDATE ON public.client_web_snapshots
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Ajouter technical_config aux déploiements pour la phase 3
ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS technical_config JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.crew_deployments 
ADD COLUMN IF NOT EXISTS technical_config JSONB DEFAULT '{}'::jsonb;

-- Ajouter discovered_context pour stocker le contexte découvert automatiquement
ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS discovered_context JSONB DEFAULT '{}'::jsonb;

ALTER TABLE public.crew_deployments 
ADD COLUMN IF NOT EXISTS discovered_context JSONB DEFAULT '{}'::jsonb;