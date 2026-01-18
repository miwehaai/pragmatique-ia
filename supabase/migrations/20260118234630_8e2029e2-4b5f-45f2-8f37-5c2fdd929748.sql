-- =============================================
-- PHASE 1: Système de missions complètes
-- =============================================

-- Catégories métier pour les missions
CREATE TABLE public.mission_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  nom TEXT NOT NULL,
  description TEXT,
  icone TEXT DEFAULT 'Briefcase',
  couleur TEXT DEFAULT 'blue',
  ordre INTEGER DEFAULT 0,
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Templates de missions réutilisables
CREATE TABLE public.mission_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  categorie_id UUID REFERENCES public.mission_categories(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  nom TEXT NOT NULL,
  description TEXT,
  objectif TEXT,
  instructions_systeme TEXT,
  etapes_json JSONB DEFAULT '[]'::jsonb,
  variables_requises JSONB DEFAULT '[]'::jsonb,
  outils_requis TEXT[] DEFAULT '{}',
  duree_estimee_minutes INTEGER,
  complexite TEXT DEFAULT 'medium' CHECK (complexite IN ('low', 'medium', 'high', 'expert')),
  est_public BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Missions assignées aux agents/équipes d'un client
CREATE TABLE public.agent_missions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  crew_id UUID REFERENCES public.crews(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  template_id UUID REFERENCES public.mission_templates(id) ON DELETE SET NULL,
  nom TEXT NOT NULL,
  description TEXT,
  objectif TEXT,
  instructions_personnalisees TEXT,
  etapes_json JSONB DEFAULT '[]'::jsonb,
  variables_config JSONB DEFAULT '{}'::jsonb,
  outils_actives TEXT[] DEFAULT '{}',
  priorite INTEGER DEFAULT 5,
  actif BOOLEAN DEFAULT true,
  planification_cron TEXT,
  derniere_execution TIMESTAMP WITH TIME ZONE,
  prochaine_execution TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Tâches individuelles dans une mission
CREATE TABLE public.mission_tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mission_id UUID NOT NULL REFERENCES public.agent_missions(id) ON DELETE CASCADE,
  ordre INTEGER NOT NULL DEFAULT 0,
  nom TEXT NOT NULL,
  description TEXT,
  type_tache TEXT NOT NULL DEFAULT 'action' CHECK (type_tache IN ('action', 'condition', 'boucle', 'parallele', 'attente', 'approbation')),
  agent_assigne_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  instructions TEXT,
  outils_requis TEXT[] DEFAULT '{}',
  entrees_json JSONB DEFAULT '{}'::jsonb,
  sorties_attendues JSONB DEFAULT '{}'::jsonb,
  conditions_json JSONB,
  timeout_seconds INTEGER DEFAULT 300,
  retry_count INTEGER DEFAULT 3,
  dependances TEXT[] DEFAULT '{}',
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Exécutions de missions (historique complet)
CREATE TABLE public.mission_executions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mission_id UUID NOT NULL REFERENCES public.agent_missions(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  statut TEXT NOT NULL DEFAULT 'pending' CHECK (statut IN ('pending', 'running', 'paused', 'completed', 'failed', 'cancelled')),
  declencheur TEXT DEFAULT 'manual',
  variables_entree JSONB DEFAULT '{}'::jsonb,
  resultats_json JSONB DEFAULT '{}'::jsonb,
  erreurs_json JSONB DEFAULT '[]'::jsonb,
  logs_json JSONB DEFAULT '[]'::jsonb,
  tache_courante_id UUID,
  progression_pourcent INTEGER DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  duration_ms INTEGER,
  tokens_utilises INTEGER DEFAULT 0,
  cout_estime DECIMAL(10,4) DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Exécutions de tâches individuelles
CREATE TABLE public.task_executions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  mission_execution_id UUID NOT NULL REFERENCES public.mission_executions(id) ON DELETE CASCADE,
  task_id UUID NOT NULL REFERENCES public.mission_tasks(id) ON DELETE CASCADE,
  statut TEXT NOT NULL DEFAULT 'pending' CHECK (statut IN ('pending', 'running', 'completed', 'failed', 'skipped')),
  entrees_json JSONB DEFAULT '{}'::jsonb,
  sorties_json JSONB DEFAULT '{}'::jsonb,
  erreur TEXT,
  logs_json JSONB DEFAULT '[]'::jsonb,
  tentatives INTEGER DEFAULT 0,
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  duration_ms INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =============================================
-- PHASE 2: Système d'intégrations client
-- =============================================

-- Catégories d'intégrations
CREATE TABLE public.integration_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  nom TEXT NOT NULL,
  description TEXT,
  icone TEXT DEFAULT 'Plug',
  couleur TEXT DEFAULT 'gray',
  ordre INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Templates d'intégrations disponibles
CREATE TABLE public.integration_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  categorie_id UUID REFERENCES public.integration_categories(id) ON DELETE SET NULL,
  code TEXT NOT NULL UNIQUE,
  nom TEXT NOT NULL,
  description TEXT,
  logo_url TEXT,
  site_web TEXT,
  documentation_url TEXT,
  type_auth TEXT NOT NULL DEFAULT 'api_key' CHECK (type_auth IN ('api_key', 'oauth2', 'basic', 'bearer', 'webhook', 'custom')),
  champs_config JSONB NOT NULL DEFAULT '[]'::jsonb,
  endpoints_json JSONB DEFAULT '{}'::jsonb,
  actions_disponibles JSONB DEFAULT '[]'::jsonb,
  webhooks_supportes BOOLEAN DEFAULT false,
  test_endpoint TEXT,
  actif BOOLEAN DEFAULT true,
  populaire BOOLEAN DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Intégrations configurées par client (avec credentials chiffrés)
CREATE TABLE public.client_integrations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  template_id UUID NOT NULL REFERENCES public.integration_templates(id) ON DELETE CASCADE,
  nom_personnalise TEXT,
  config_chiffree TEXT NOT NULL,
  config_publique JSONB DEFAULT '{}'::jsonb,
  statut TEXT NOT NULL DEFAULT 'pending' CHECK (statut IN ('pending', 'active', 'error', 'disabled')),
  derniere_verification TIMESTAMP WITH TIME ZONE,
  derniere_erreur TEXT,
  webhook_url TEXT,
  webhook_secret TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(client_id, template_id)
);

-- Logs d'utilisation des intégrations
CREATE TABLE public.integration_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  integration_id UUID NOT NULL REFERENCES public.client_integrations(id) ON DELETE CASCADE,
  mission_execution_id UUID REFERENCES public.mission_executions(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  endpoint TEXT,
  methode TEXT,
  request_data JSONB,
  response_status INTEGER,
  response_data JSONB,
  erreur TEXT,
  duration_ms INTEGER,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- =============================================
-- Triggers
-- =============================================

-- Trigger pour updated_at sur mission_templates
CREATE TRIGGER update_mission_templates_updated_at
  BEFORE UPDATE ON public.mission_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger pour updated_at sur agent_missions
CREATE TRIGGER update_agent_missions_updated_at
  BEFORE UPDATE ON public.agent_missions
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger pour updated_at sur integration_templates
CREATE TRIGGER update_integration_templates_updated_at
  BEFORE UPDATE ON public.integration_templates
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Trigger pour updated_at sur client_integrations
CREATE TRIGGER update_client_integrations_updated_at
  BEFORE UPDATE ON public.client_integrations
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- =============================================
-- RLS Policies (utilisant has_role RPC)
-- =============================================

-- Enable RLS
ALTER TABLE public.mission_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_logs ENABLE ROW LEVEL SECURITY;

-- Catégories et templates visibles par tous les authentifiés
CREATE POLICY "mission_categories_select" ON public.mission_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "mission_templates_select" ON public.mission_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY "integration_categories_select" ON public.integration_categories FOR SELECT TO authenticated USING (true);
CREATE POLICY "integration_templates_select" ON public.integration_templates FOR SELECT TO authenticated USING (true);

-- Gestion admin pour catégories et templates (via has_role RPC)
CREATE POLICY "mission_categories_admin" ON public.mission_categories FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "mission_templates_admin" ON public.mission_templates FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "integration_categories_admin" ON public.integration_categories FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "integration_templates_admin" ON public.integration_templates FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));

-- Missions : admins voient tout, clients voient les leurs
CREATE POLICY "agent_missions_admin" ON public.agent_missions FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "agent_missions_client" ON public.agent_missions FOR SELECT TO authenticated 
  USING (client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid()));

-- Tâches de missions
CREATE POLICY "mission_tasks_admin" ON public.mission_tasks FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "mission_tasks_client" ON public.mission_tasks FOR SELECT TO authenticated 
  USING (mission_id IN (SELECT id FROM public.agent_missions WHERE client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid())));

-- Exécutions de missions
CREATE POLICY "mission_executions_admin" ON public.mission_executions FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "mission_executions_client" ON public.mission_executions FOR ALL TO authenticated 
  USING (client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid()));

-- Exécutions de tâches
CREATE POLICY "task_executions_admin" ON public.task_executions FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "task_executions_client" ON public.task_executions FOR SELECT TO authenticated 
  USING (mission_execution_id IN (SELECT id FROM public.mission_executions WHERE client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid())));

-- Intégrations client
CREATE POLICY "client_integrations_admin" ON public.client_integrations FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "client_integrations_client" ON public.client_integrations FOR ALL TO authenticated 
  USING (client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid()));

-- Logs d'intégration
CREATE POLICY "integration_logs_admin" ON public.integration_logs FOR ALL TO authenticated 
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "integration_logs_client" ON public.integration_logs FOR SELECT TO authenticated 
  USING (integration_id IN (SELECT id FROM public.client_integrations WHERE client_id IN (SELECT client_id FROM public.utilisateurs_client WHERE user_id = auth.uid())));