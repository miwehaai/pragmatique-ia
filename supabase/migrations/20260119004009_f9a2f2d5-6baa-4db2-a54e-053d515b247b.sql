
-- ============================================
-- NETTOYAGE DES TABLES OBSOLÈTES VIDES
-- ============================================

-- Supprimer les tables vides qui ne sont plus utilisées
DROP TABLE IF EXISTS public.client_deployed_agents CASCADE;
DROP TABLE IF EXISTS public.client_agent_teams CASCADE;

-- Supprimer les anciennes tables crews obsolètes 
DROP TABLE IF EXISTS public.crews_crewai CASCADE;
DROP TABLE IF EXISTS public.internal_agent_teams CASCADE;
DROP TABLE IF EXISTS public.internal_agents CASCADE;
DROP TABLE IF EXISTS public.agents_library CASCADE;

-- ============================================
-- AJOUTER SOURCE_CREW_ID À crew_members
-- ============================================
-- Pour le lien avec les templates (agents de la bibliothèque)
ALTER TABLE public.crew_members 
ADD COLUMN IF NOT EXISTS source_agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL;

-- ============================================
-- AJOUTER COLONNES MANQUANTES À agents POUR SOUS-AGENTS
-- ============================================
-- Le domaine fonctionnel pour catégoriser les agents
COMMENT ON COLUMN public.agents.domaine_fonctionnel IS 'Domaine métier: prospection, relation_client, finance, contenu, logistique, rh, technique, support, etc.';

-- ============================================
-- CRÉER UN TYPE ENUM POUR LES DOMAINES
-- ============================================
DO $$ 
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'domaine_agent') THEN
    CREATE TYPE public.domaine_agent AS ENUM (
      'prospection',
      'relation_client', 
      'finance',
      'contenu',
      'logistique',
      'rh',
      'technique',
      'support',
      'administration',
      'autre'
    );
  END IF;
END $$;

-- ============================================
-- TABLE DE LIAISON AGENT - SOUS-AGENTS (pour les tâches)
-- ============================================
-- Note: la relation parent-enfant existe déjà via parent_agent_id

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_agents_niveau ON public.agents(niveau);
CREATE INDEX IF NOT EXISTS idx_agents_usage_type ON public.agents(usage_type);
CREATE INDEX IF NOT EXISTS idx_agents_actif ON public.agents(actif);

-- ============================================
-- VUE POUR LES AGENTS AVEC LEURS SOUS-AGENTS
-- ============================================
CREATE OR REPLACE VIEW public.agents_hierarchie AS
SELECT 
  a.*,
  p.nom as parent_nom,
  p.prenom as parent_prenom,
  COALESCE(
    (SELECT COUNT(*) FROM public.agents sa WHERE sa.parent_agent_id = a.id),
    0
  ) as nombre_sous_agents
FROM public.agents a
LEFT JOIN public.agents p ON a.parent_agent_id = p.id;

-- ============================================
-- FONCTION POUR DÉPLOYER UNE ÉQUIPE COMPLÈTE
-- ============================================
CREATE OR REPLACE FUNCTION public.deploy_crew_to_client(
  p_crew_id UUID,
  p_client_id UUID,
  p_projet_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_crew RECORD;
  v_deployment_id UUID;
  v_agent RECORD;
  v_deployed_agent_id UUID;
  v_agent_mapping JSONB := '{}';
BEGIN
  -- Récupérer l'équipe source
  SELECT * INTO v_crew FROM crews WHERE id = p_crew_id;
  IF v_crew IS NULL THEN
    RAISE EXCEPTION 'Crew not found: %', p_crew_id;
  END IF;
  
  -- Créer le déploiement d'équipe
  INSERT INTO crew_deployments (
    source_crew_id,
    client_id,
    projet_id,
    nom,
    description,
    objectif,
    process,
    is_verbose,
    use_memory,
    ollama_model,
    config,
    status,
    deployed_at
  ) VALUES (
    p_crew_id,
    p_client_id,
    p_projet_id,
    v_crew.nom,
    v_crew.description,
    v_crew.objectif,
    v_crew.process,
    v_crew.is_verbose,
    v_crew.use_memory,
    v_crew.ollama_model,
    v_crew.config,
    'deployed',
    NOW()
  ) RETURNING id INTO v_deployment_id;
  
  -- Déployer chaque agent de l'équipe (avec ses sous-agents)
  FOR v_agent IN 
    SELECT a.*, cm.ordre, cm.role_dans_equipe, cm.est_coordinateur
    FROM crew_members cm
    JOIN agents a ON a.id = cm.agent_id
    WHERE cm.crew_id = p_crew_id
    ORDER BY cm.ordre
  LOOP
    -- Déployer l'agent principal
    v_deployed_agent_id := deploy_agent_to_client(
      v_agent.id, 
      p_client_id, 
      p_projet_id
    );
    
    -- Lier l'agent au déploiement d'équipe
    UPDATE agent_deployments 
    SET crew_deployment_id = v_deployment_id
    WHERE id = v_deployed_agent_id;
    
    -- Ajouter à la table de liaison
    INSERT INTO crew_deployment_members (
      crew_deployment_id,
      agent_deployment_id,
      ordre,
      role_dans_equipe,
      est_coordinateur
    ) VALUES (
      v_deployment_id,
      v_deployed_agent_id,
      v_agent.ordre,
      v_agent.role_dans_equipe,
      v_agent.est_coordinateur
    );
    
    -- Mapper l'agent source vers le déploiement
    v_agent_mapping := v_agent_mapping || jsonb_build_object(v_agent.id::text, v_deployed_agent_id);
    
    -- Déployer les sous-agents récursivement
    PERFORM deploy_sub_agents(v_agent.id, v_deployed_agent_id, p_client_id, p_projet_id, v_deployment_id);
  END LOOP;
  
  RETURN v_deployment_id;
END;
$$;

-- ============================================
-- FONCTION RÉCURSIVE POUR DÉPLOYER LES SOUS-AGENTS
-- ============================================
CREATE OR REPLACE FUNCTION public.deploy_sub_agents(
  p_parent_agent_id UUID,
  p_parent_deployment_id UUID,
  p_client_id UUID,
  p_projet_id UUID,
  p_crew_deployment_id UUID
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_sub_agent RECORD;
  v_sub_deployment_id UUID;
BEGIN
  -- Parcourir tous les sous-agents
  FOR v_sub_agent IN 
    SELECT * FROM agents 
    WHERE parent_agent_id = p_parent_agent_id
    ORDER BY ordre_dans_parent
  LOOP
    -- Déployer le sous-agent
    v_sub_deployment_id := deploy_agent_to_client(
      v_sub_agent.id, 
      p_client_id, 
      p_projet_id
    );
    
    -- Lier au parent déployé et à l'équipe
    UPDATE agent_deployments 
    SET 
      parent_deployment_id = p_parent_deployment_id,
      crew_deployment_id = p_crew_deployment_id,
      niveau = v_sub_agent.niveau,
      domaine_fonctionnel = v_sub_agent.domaine_fonctionnel
    WHERE id = v_sub_deployment_id;
    
    -- Déployer récursivement les sous-sous-agents
    PERFORM deploy_sub_agents(v_sub_agent.id, v_sub_deployment_id, p_client_id, p_projet_id, p_crew_deployment_id);
  END LOOP;
END;
$$;
