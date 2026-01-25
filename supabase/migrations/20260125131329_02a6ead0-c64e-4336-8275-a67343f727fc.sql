-- Table des sous-agents (capacités/outils réutilisables)
CREATE TABLE public.sub_agents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nom VARCHAR(100) NOT NULL,
  description TEXT,
  capability_type VARCHAR(50) NOT NULL DEFAULT 'tool',
  icon_name VARCHAR(50),
  instructions TEXT,
  tools_config JSONB DEFAULT '[]'::jsonb,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Table de liaison agent-spécialiste <-> sous-agents (many-to-many)
CREATE TABLE public.agent_sub_agents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  sub_agent_id UUID NOT NULL REFERENCES public.sub_agents(id) ON DELETE CASCADE,
  priority INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT true,
  custom_instructions TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(agent_id, sub_agent_id)
);

-- Index pour les performances
CREATE INDEX idx_agent_sub_agents_agent ON public.agent_sub_agents(agent_id);
CREATE INDEX idx_agent_sub_agents_sub_agent ON public.agent_sub_agents(sub_agent_id);
CREATE INDEX idx_sub_agents_active ON public.sub_agents(is_active);

-- Trigger pour updated_at
CREATE TRIGGER update_sub_agents_updated_at
  BEFORE UPDATE ON public.sub_agents
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- RLS avec policies simples pour authenticated users
ALTER TABLE public.sub_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agent_sub_agents ENABLE ROW LEVEL SECURITY;

-- Policies permissives pour sub_agents
CREATE POLICY "Allow all for authenticated on sub_agents"
  ON public.sub_agents FOR ALL
  USING (auth.role() = 'authenticated');

-- Policies pour agent_sub_agents
CREATE POLICY "Allow all for authenticated on agent_sub_agents"
  ON public.agent_sub_agents FOR ALL
  USING (auth.role() = 'authenticated');

-- Insérer quelques sous-agents de base
INSERT INTO public.sub_agents (nom, description, capability_type, icon_name, instructions, tools_config) VALUES
('Recherche Web', 'Capacité de recherche sur internet', 'tool', 'Search', 'Effectue des recherches web approfondies pour trouver des informations pertinentes.', '["web_search", "scrape_website"]'),
('Analyse de Documents', 'Lecture et analyse de PDF/documents', 'tool', 'FileText', 'Analyse et extrait les informations clés des documents fournis.', '["pdf_analyze", "document_extract"]'),
('Génération d''Images', 'Création d''images via IA', 'tool', 'Image', 'Génère des images de haute qualité selon les spécifications.', '["image_generate", "comfyui_workflow"]'),
('Analyse Visuelle', 'Analyse et description d''images', 'tool', 'Eye', 'Analyse les images pour en extraire le contenu et la signification.', '["image_analyze", "vision_describe"]'),
('Calcul & Données', 'Traitement de données et calculs', 'skill', 'Calculator', 'Effectue des calculs complexes et analyse des jeux de données.', '["calculate", "data_analyze"]'),
('Rédaction SEO', 'Optimisation pour les moteurs de recherche', 'skill', 'TrendingUp', 'Rédige du contenu optimisé pour le référencement naturel.', '["seo_analyze", "keyword_research"]'),
('Email & Communication', 'Rédaction de communications', 'skill', 'Mail', 'Rédige des emails professionnels et communications marketing.', '["email_draft", "template_apply"]'),
('Base de Données', 'Requêtes et gestion de données', 'tool', 'Database', 'Interroge et manipule les bases de données pour extraire des insights.', '["db_query", "schema_analyze"]'),
('Planification', 'Gestion du temps et des tâches', 'action', 'Calendar', 'Organise et planifie les tâches et événements.', '["schedule_task", "reminder_set"]'),
('Validation Qualité', 'Contrôle qualité des livrables', 'action', 'CheckCircle', 'Vérifie la qualité et la conformité des productions.', '["quality_check", "compliance_verify"]');