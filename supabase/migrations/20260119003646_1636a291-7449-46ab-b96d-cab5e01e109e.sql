
-- ============================================
-- ARCHITECTURE MODULAIRE DES AGENTS IA
-- Phase 1: Structure des tables
-- ============================================

-- 1. Ajouter la colonne parent_agent_id à la table agents pour les sous-agents
ALTER TABLE public.agents 
ADD COLUMN IF NOT EXISTS parent_agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL;

-- 2. Ajouter un niveau de profondeur pour l'orchestration
ALTER TABLE public.agents 
ADD COLUMN IF NOT EXISTS niveau INTEGER DEFAULT 0;

-- 3. Ajouter une colonne pour définir le domaine fonctionnel
ALTER TABLE public.agents 
ADD COLUMN IF NOT EXISTS domaine_fonctionnel TEXT;

-- 4. Ajouter ordre d'exécution dans le parent
ALTER TABLE public.agents 
ADD COLUMN IF NOT EXISTS ordre_dans_parent INTEGER DEFAULT 0;

-- 5. Index pour optimiser les requêtes parent-enfant
CREATE INDEX IF NOT EXISTS idx_agents_parent_agent_id ON public.agents(parent_agent_id);
CREATE INDEX IF NOT EXISTS idx_agents_domaine ON public.agents(domaine_fonctionnel);

-- ============================================
-- TABLE DE DÉPLOIEMENT D'ÉQUIPES (crew_deployments)
-- ============================================

CREATE TABLE IF NOT EXISTS public.crew_deployments (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    source_crew_id UUID REFERENCES public.crews(id) ON DELETE SET NULL,
    source_version VARCHAR,
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
    nom VARCHAR NOT NULL,
    description TEXT,
    objectif TEXT,
    process VARCHAR DEFAULT 'hierarchical',
    is_verbose BOOLEAN DEFAULT false,
    use_memory BOOLEAN DEFAULT true,
    ollama_model VARCHAR,
    ollama_endpoint TEXT,
    config JSONB DEFAULT '{}',
    status VARCHAR DEFAULT 'pending',
    actif BOOLEAN DEFAULT true,
    deployed_at TIMESTAMPTZ,
    last_sync_at TIMESTAMPTZ,
    sync_status VARCHAR DEFAULT 'pending',
    sync_error TEXT,
    killswitch_activated BOOLEAN DEFAULT false,
    killswitch_activated_at TIMESTAMPTZ,
    killswitch_reason TEXT,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

-- 6. Ajouter parent_deployment_id pour les sous-agents déployés
ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS parent_deployment_id UUID REFERENCES public.agent_deployments(id) ON DELETE SET NULL;

-- 7. Ajouter niveau et domaine aux agents déployés
ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS niveau INTEGER DEFAULT 0;

ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS domaine_fonctionnel TEXT;

ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS ordre_dans_parent INTEGER DEFAULT 0;

-- 8. Ajouter le lien vers le crew déployé
ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS crew_deployment_id UUID REFERENCES public.crew_deployments(id) ON DELETE SET NULL;

-- Index pour les agents déployés
CREATE INDEX IF NOT EXISTS idx_agent_deployments_parent ON public.agent_deployments(parent_deployment_id);
CREATE INDEX IF NOT EXISTS idx_agent_deployments_crew ON public.agent_deployments(crew_deployment_id);

-- ============================================
-- TABLE DE LIAISON ÉQUIPE-AGENTS DÉPLOYÉS
-- ============================================

CREATE TABLE IF NOT EXISTS public.crew_deployment_members (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    crew_deployment_id UUID NOT NULL REFERENCES public.crew_deployments(id) ON DELETE CASCADE,
    agent_deployment_id UUID NOT NULL REFERENCES public.agent_deployments(id) ON DELETE CASCADE,
    ordre INTEGER DEFAULT 0,
    role_dans_equipe VARCHAR,
    est_coordinateur BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(crew_deployment_id, agent_deployment_id)
);

-- Index
CREATE INDEX IF NOT EXISTS idx_crew_deployment_members_crew ON public.crew_deployment_members(crew_deployment_id);
CREATE INDEX IF NOT EXISTS idx_crew_deployment_members_agent ON public.crew_deployment_members(agent_deployment_id);

-- ============================================
-- MISE À JOUR DE LA TABLE CREW_MEMBERS (templates)
-- ============================================

ALTER TABLE public.crew_members 
ADD COLUMN IF NOT EXISTS role_dans_equipe VARCHAR;

ALTER TABLE public.crew_members 
ADD COLUMN IF NOT EXISTS est_coordinateur BOOLEAN DEFAULT false;

-- ============================================
-- TRIGGER updated_at
-- ============================================

CREATE TRIGGER update_crew_deployments_updated_at
BEFORE UPDATE ON public.crew_deployments
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================
-- RLS POLICIES
-- ============================================

ALTER TABLE public.crew_deployments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all crew_deployments" 
ON public.crew_deployments 
FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = auth.uid() AND role = 'admin'
    )
);

CREATE POLICY "Clients can view their own crew_deployments" 
ON public.crew_deployments 
FOR SELECT 
USING (
    client_id IN (
        SELECT client_id FROM public.utilisateurs_client 
        WHERE user_id = auth.uid()
    )
);

ALTER TABLE public.crew_deployment_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all crew_deployment_members" 
ON public.crew_deployment_members 
FOR ALL 
USING (
    EXISTS (
        SELECT 1 FROM public.user_roles 
        WHERE user_id = auth.uid() AND role = 'admin'
    )
);

CREATE POLICY "Clients can view their own crew_deployment_members" 
ON public.crew_deployment_members 
FOR SELECT 
USING (
    crew_deployment_id IN (
        SELECT id FROM public.crew_deployments 
        WHERE client_id IN (
            SELECT client_id FROM public.utilisateurs_client 
            WHERE user_id = auth.uid()
        )
    )
);
