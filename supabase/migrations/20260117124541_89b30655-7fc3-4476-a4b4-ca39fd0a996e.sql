-- =====================================================
-- PHASE 1: Bibliothèque d'Agents et Outils Sécurisés
-- =====================================================

-- 1. Enum pour les catégories d'outils
CREATE TYPE tool_category AS ENUM (
  'crm', 'email', 'website', 'social', 'ai', 'banking', 
  'erp', 'storage', 'communication', 'analytics', 'other'
);

-- 2. Table agents_library (Bibliothèque d'agents templates)
CREATE TABLE public.agents_library (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom_agent TEXT NOT NULL,
  description TEXT,
  categorie TEXT, -- "assistant", "analyste", "commercial", etc.
  mission TEXT,
  instructions TEXT,
  limites TEXT,
  sources_donnees TEXT,
  role_crewai TEXT,
  goal_crewai TEXT,
  backstory_crewai TEXT,
  tools_crewai JSONB DEFAULT '[]'::jsonb,
  allow_delegation BOOLEAN DEFAULT false,
  max_iter INTEGER DEFAULT 15,
  max_rpm INTEGER,
  config_crewai JSONB DEFAULT '{}'::jsonb,
  version TEXT DEFAULT '1.0',
  est_public BOOLEAN DEFAULT true,
  icon_name TEXT DEFAULT 'Bot',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS pour agents_library
ALTER TABLE public.agents_library ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage agents_library"
  ON public.agents_library FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Client users can view public agents"
  ON public.agents_library FOR SELECT
  USING (est_public = true AND auth.uid() IS NOT NULL);

-- 3. Table tool_templates (Catalogue d'outils prédéfinis)
CREATE TABLE public.tool_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT UNIQUE NOT NULL,
  nom TEXT NOT NULL,
  categorie tool_category NOT NULL,
  description TEXT,
  required_secrets TEXT[] DEFAULT '{}',
  optional_secrets TEXT[] DEFAULT '{}',
  icon_name TEXT DEFAULT 'Wrench',
  documentation_url TEXT,
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS pour tool_templates
ALTER TABLE public.tool_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone authenticated can view tool_templates"
  ON public.tool_templates FOR SELECT
  USING (auth.uid() IS NOT NULL AND actif = true);

CREATE POLICY "Admins can manage tool_templates"
  ON public.tool_templates FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

-- Données initiales des outils
INSERT INTO public.tool_templates (code, nom, categorie, required_secrets, optional_secrets, icon_name, description) VALUES
  ('salesforce', 'Salesforce CRM', 'crm', ARRAY['api_key', 'instance_url', 'client_id', 'client_secret'], ARRAY['sandbox_mode'], 'Database', 'CRM leader mondial pour la gestion de la relation client'),
  ('hubspot', 'HubSpot', 'crm', ARRAY['api_key'], ARRAY['portal_id'], 'Users', 'Plateforme CRM tout-en-un'),
  ('pipedrive', 'Pipedrive', 'crm', ARRAY['api_token'], ARRAY[]::TEXT[], 'Target', 'CRM axé sur les ventes'),
  ('gmail', 'Gmail', 'email', ARRAY['email', 'app_password'], ARRAY[]::TEXT[], 'Mail', 'Service email professionnel Google'),
  ('outlook', 'Outlook/Microsoft 365', 'email', ARRAY['client_id', 'client_secret', 'tenant_id'], ARRAY[]::TEXT[], 'Mail', 'Service email Microsoft'),
  ('sendgrid', 'SendGrid', 'email', ARRAY['api_key'], ARRAY[]::TEXT[], 'Send', 'Plateforme d''envoi d''emails transactionnels'),
  ('stripe', 'Stripe', 'banking', ARRAY['api_key', 'webhook_secret'], ARRAY['test_mode'], 'CreditCard', 'Plateforme de paiement en ligne'),
  ('qonto', 'Qonto', 'banking', ARRAY['api_key', 'organization_id'], ARRAY[]::TEXT[], 'Building', 'Banque en ligne pour entreprises'),
  ('pennylane', 'Pennylane', 'banking', ARRAY['api_key'], ARRAY[]::TEXT[], 'Calculator', 'Comptabilité et gestion financière'),
  ('linkedin', 'LinkedIn', 'social', ARRAY['access_token'], ARRAY['client_id', 'client_secret'], 'Linkedin', 'Réseau social professionnel'),
  ('twitter', 'Twitter/X', 'social', ARRAY['api_key', 'api_secret', 'access_token', 'access_token_secret'], ARRAY[]::TEXT[], 'Twitter', 'Réseau social'),
  ('facebook', 'Facebook/Meta', 'social', ARRAY['access_token', 'page_id'], ARRAY[]::TEXT[], 'Facebook', 'Réseau social et publicité'),
  ('notion', 'Notion', 'storage', ARRAY['integration_token'], ARRAY['database_id'], 'FileText', 'Espace de travail collaboratif'),
  ('google_drive', 'Google Drive', 'storage', ARRAY['client_id', 'client_secret', 'refresh_token'], ARRAY[]::TEXT[], 'FolderOpen', 'Stockage cloud Google'),
  ('dropbox', 'Dropbox', 'storage', ARRAY['access_token'], ARRAY[]::TEXT[], 'Cloud', 'Stockage cloud'),
  ('slack', 'Slack', 'communication', ARRAY['bot_token'], ARRAY['webhook_url'], 'MessageSquare', 'Communication d''équipe'),
  ('teams', 'Microsoft Teams', 'communication', ARRAY['webhook_url'], ARRAY['client_id', 'client_secret'], 'Users', 'Communication Microsoft'),
  ('discord', 'Discord', 'communication', ARRAY['bot_token'], ARRAY['webhook_url'], 'MessageCircle', 'Serveur de communication'),
  ('google_analytics', 'Google Analytics', 'analytics', ARRAY['property_id', 'client_email', 'private_key'], ARRAY[]::TEXT[], 'BarChart', 'Analyse de trafic web'),
  ('matomo', 'Matomo', 'analytics', ARRAY['api_token', 'site_id', 'url'], ARRAY[]::TEXT[], 'PieChart', 'Analytics open source'),
  ('openai', 'OpenAI', 'ai', ARRAY['api_key'], ARRAY['organization_id'], 'Bot', 'API GPT et modèles IA'),
  ('anthropic', 'Anthropic Claude', 'ai', ARRAY['api_key'], ARRAY[]::TEXT[], 'Brain', 'API Claude'),
  ('ollama_custom', 'Ollama Custom', 'ai', ARRAY['endpoint'], ARRAY['model'], 'Server', 'Serveur Ollama personnalisé'),
  ('wordpress', 'WordPress', 'website', ARRAY['url', 'username', 'app_password'], ARRAY[]::TEXT[], 'Globe', 'CMS WordPress'),
  ('shopify', 'Shopify', 'website', ARRAY['api_key', 'api_secret', 'store_url'], ARRAY[]::TEXT[], 'ShoppingBag', 'E-commerce'),
  ('woocommerce', 'WooCommerce', 'website', ARRAY['consumer_key', 'consumer_secret', 'store_url'], ARRAY[]::TEXT[], 'ShoppingCart', 'E-commerce WordPress'),
  ('sap', 'SAP', 'erp', ARRAY['api_key', 'instance_url'], ARRAY[]::TEXT[], 'Building2', 'ERP SAP'),
  ('odoo', 'Odoo', 'erp', ARRAY['url', 'db', 'username', 'api_key'], ARRAY[]::TEXT[], 'Layers', 'ERP Open Source');

-- 4. Table client_tools (Outils configurés pour un client)
CREATE TABLE public.client_tools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  template_id UUID REFERENCES public.tool_templates(id),
  nom TEXT NOT NULL,
  categorie tool_category NOT NULL,
  description TEXT,
  endpoint_url TEXT,
  config_public JSONB DEFAULT '{}'::jsonb,
  is_configured BOOLEAN DEFAULT false,
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS pour client_tools
ALTER TABLE public.client_tools ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage client_tools"
  ON public.client_tools FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Client users can view their tools"
  ON public.client_tools FOR SELECT
  USING (client_id = get_user_client_id());

CREATE POLICY "Client admins can manage their tools"
  ON public.client_tools FOR ALL
  USING (
    client_id = get_user_client_id() 
    AND is_client_admin()
  );

-- 5. Table client_tool_secrets (Secrets ultra-sécurisés)
CREATE TABLE public.client_tool_secrets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tool_id UUID NOT NULL REFERENCES public.client_tools(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  secret_name TEXT NOT NULL,
  encrypted_value TEXT NOT NULL,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tool_id, secret_name)
);

-- RLS STRICT pour client_tool_secrets - SEUL admin_client peut voir
ALTER TABLE public.client_tool_secrets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Only client admin can manage their secrets"
  ON public.client_tool_secrets FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.utilisateurs_client uc
      WHERE uc.user_id = auth.uid()
      AND uc.client_id = client_tool_secrets.client_id
      AND uc.role_client = 'admin_client'
    )
  );

-- Note: Les admins plateforme ne peuvent PAS voir les secrets
-- Cela garantit la confidentialité absolue des données sensibles client

-- 6. Table client_agent_teams (Équipes d'agents par client)
CREATE TABLE public.client_agent_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  nom TEXT NOT NULL,
  description TEXT,
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS pour client_agent_teams
ALTER TABLE public.client_agent_teams ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage client_agent_teams"
  ON public.client_agent_teams FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Client users can view their teams"
  ON public.client_agent_teams FOR SELECT
  USING (client_id = get_user_client_id());

-- 7. Table client_deployed_agents (Agents déployés dans les équipes)
CREATE TABLE public.client_deployed_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.client_agent_teams(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  library_agent_id UUID NOT NULL REFERENCES public.agents_library(id),
  nom_personnalise TEXT,
  instructions_supplementaires TEXT,
  tools_assignes UUID[] DEFAULT '{}',
  ordre INTEGER DEFAULT 0,
  actif BOOLEAN DEFAULT true,
  deployed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- RLS pour client_deployed_agents
ALTER TABLE public.client_deployed_agents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage client_deployed_agents"
  ON public.client_deployed_agents FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Client users can view their deployed agents"
  ON public.client_deployed_agents FOR SELECT
  USING (client_id = get_user_client_id());

-- 8. Triggers pour updated_at
CREATE TRIGGER update_agents_library_updated_at
  BEFORE UPDATE ON public.agents_library
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_client_tools_updated_at
  BEFORE UPDATE ON public.client_tools
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_client_tool_secrets_updated_at
  BEFORE UPDATE ON public.client_tool_secrets
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_client_agent_teams_updated_at
  BEFORE UPDATE ON public.client_agent_teams
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_client_deployed_agents_updated_at
  BEFORE UPDATE ON public.client_deployed_agents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 9. Index pour performances
CREATE INDEX idx_client_tools_client_id ON public.client_tools(client_id);
CREATE INDEX idx_client_tool_secrets_tool_id ON public.client_tool_secrets(tool_id);
CREATE INDEX idx_client_tool_secrets_client_id ON public.client_tool_secrets(client_id);
CREATE INDEX idx_client_agent_teams_client_id ON public.client_agent_teams(client_id);
CREATE INDEX idx_client_deployed_agents_team_id ON public.client_deployed_agents(team_id);
CREATE INDEX idx_client_deployed_agents_client_id ON public.client_deployed_agents(client_id);
CREATE INDEX idx_agents_library_categorie ON public.agents_library(categorie);
CREATE INDEX idx_agents_library_est_public ON public.agents_library(est_public);