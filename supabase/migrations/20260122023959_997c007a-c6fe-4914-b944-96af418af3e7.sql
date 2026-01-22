-- ============================================
-- MIGRATION: Système Orchestrateur/Spécialiste
-- ============================================

-- 1) Ajouter agent_type sur la table agents (bibliothèque)
-- Par défaut 'specialist' pour ne pas casser l'existant
ALTER TABLE public.agents 
ADD COLUMN IF NOT EXISTS agent_type TEXT NOT NULL DEFAULT 'specialist'
CHECK (agent_type IN ('orchestrator', 'specialist'));

-- 2) Ajouter agent_type sur la table agent_deployments (déploiements clients)
ALTER TABLE public.agent_deployments 
ADD COLUMN IF NOT EXISTS agent_type TEXT NOT NULL DEFAULT 'specialist'
CHECK (agent_type IN ('orchestrator', 'specialist'));

-- 3) Index pour performance
CREATE INDEX IF NOT EXISTS idx_agents_agent_type ON public.agents(agent_type);
CREATE INDEX IF NOT EXISTS idx_agent_deployments_agent_type ON public.agent_deployments(agent_type);
CREATE INDEX IF NOT EXISTS idx_crew_members_crew_agent ON public.crew_members(crew_id, agent_id);
CREATE INDEX IF NOT EXISTS idx_crew_deployment_members_crew_agent ON public.crew_deployment_members(crew_deployment_id, agent_deployment_id);

-- 4) Fonction de validation de composition d'équipe (crews - bibliothèque)
CREATE OR REPLACE FUNCTION public.validate_crew_composition(p_crew_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_orchestrator_count INTEGER;
  v_specialist_count INTEGER;
  v_result JSONB;
BEGIN
  -- Compter les orchestrateurs
  SELECT COUNT(*) INTO v_orchestrator_count
  FROM crew_members cm
  JOIN agents a ON a.id = cm.agent_id
  WHERE cm.crew_id = p_crew_id AND a.agent_type = 'orchestrator';
  
  -- Compter les spécialistes
  SELECT COUNT(*) INTO v_specialist_count
  FROM crew_members cm
  JOIN agents a ON a.id = cm.agent_id
  WHERE cm.crew_id = p_crew_id AND a.agent_type = 'specialist';
  
  v_result := jsonb_build_object(
    'orchestrator_count', v_orchestrator_count,
    'specialist_count', v_specialist_count,
    'is_valid', (v_orchestrator_count = 1 AND v_specialist_count >= 1),
    'errors', CASE 
      WHEN v_orchestrator_count = 0 THEN 'L''équipe doit avoir exactement 1 orchestrateur'
      WHEN v_orchestrator_count > 1 THEN 'L''équipe ne peut avoir qu''un seul orchestrateur'
      WHEN v_specialist_count = 0 THEN 'L''équipe doit avoir au moins 1 spécialiste'
      ELSE NULL
    END
  );
  
  RETURN v_result;
END;
$$;

-- 5) Fonction de validation pour crew_deployments (déploiements clients)
CREATE OR REPLACE FUNCTION public.validate_crew_deployment_composition(p_crew_deployment_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_orchestrator_count INTEGER;
  v_specialist_count INTEGER;
  v_result JSONB;
BEGIN
  -- Compter les orchestrateurs
  SELECT COUNT(*) INTO v_orchestrator_count
  FROM crew_deployment_members cdm
  JOIN agent_deployments ad ON ad.id = cdm.agent_deployment_id
  WHERE cdm.crew_deployment_id = p_crew_deployment_id AND ad.agent_type = 'orchestrator';
  
  -- Compter les spécialistes
  SELECT COUNT(*) INTO v_specialist_count
  FROM crew_deployment_members cdm
  JOIN agent_deployments ad ON ad.id = cdm.agent_deployment_id
  WHERE cdm.crew_deployment_id = p_crew_deployment_id AND ad.agent_type = 'specialist';
  
  v_result := jsonb_build_object(
    'orchestrator_count', v_orchestrator_count,
    'specialist_count', v_specialist_count,
    'is_valid', (v_orchestrator_count = 1 AND v_specialist_count >= 1),
    'errors', CASE 
      WHEN v_orchestrator_count = 0 THEN 'L''équipe doit avoir exactement 1 orchestrateur'
      WHEN v_orchestrator_count > 1 THEN 'L''équipe ne peut avoir qu''un seul orchestrateur'
      WHEN v_specialist_count = 0 THEN 'L''équipe doit avoir au moins 1 spécialiste'
      ELSE NULL
    END
  );
  
  RETURN v_result;
END;
$$;

-- 6) Fonction pour récupérer l'orchestrateur d'une équipe
CREATE OR REPLACE FUNCTION public.get_crew_orchestrator(p_crew_id UUID)
RETURNS TABLE(
  agent_id UUID,
  agent_nom TEXT,
  agent_prenom TEXT,
  role_crewai TEXT,
  goal_crewai TEXT,
  instructions TEXT
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.nom,
    a.prenom,
    a.role_crewai,
    a.goal_crewai,
    a.instructions
  FROM crew_members cm
  JOIN agents a ON a.id = cm.agent_id
  WHERE cm.crew_id = p_crew_id AND a.agent_type = 'orchestrator'
  LIMIT 1;
END;
$$;

-- 7) Fonction pour récupérer les spécialistes d'une équipe
CREATE OR REPLACE FUNCTION public.get_crew_specialists(p_crew_id UUID)
RETURNS TABLE(
  agent_id UUID,
  agent_nom TEXT,
  agent_prenom TEXT,
  role_crewai TEXT,
  goal_crewai TEXT,
  instructions TEXT,
  categorie TEXT,
  ordre INTEGER
)
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    a.id,
    a.nom,
    a.prenom,
    a.role_crewai,
    a.goal_crewai,
    a.instructions,
    a.categorie,
    cm.ordre
  FROM crew_members cm
  JOIN agents a ON a.id = cm.agent_id
  WHERE cm.crew_id = p_crew_id AND a.agent_type = 'specialist'
  ORDER BY cm.ordre NULLS LAST;
END;
$$;

-- 8) Trigger de validation sur crew_members (optionnel - warning mode)
-- Note: On utilise un trigger AFTER qui log les erreurs plutôt que bloquer
-- pour permettre la création progressive d'équipes

CREATE OR REPLACE FUNCTION public.check_crew_composition_warning()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_validation JSONB;
BEGIN
  -- Valider la composition après modification
  v_validation := validate_crew_composition(COALESCE(NEW.crew_id, OLD.crew_id));
  
  -- Log si invalide (ne bloque pas)
  IF NOT (v_validation->>'is_valid')::boolean THEN
    RAISE NOTICE 'Composition équipe non valide: %', v_validation->>'errors';
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Créer le trigger si pas existant
DROP TRIGGER IF EXISTS trg_check_crew_composition ON public.crew_members;
CREATE TRIGGER trg_check_crew_composition
AFTER INSERT OR UPDATE OR DELETE ON public.crew_members
FOR EACH ROW
EXECUTE FUNCTION public.check_crew_composition_warning();

-- 9) Commentaires pour documentation
COMMENT ON COLUMN public.agents.agent_type IS 'Type d''agent: orchestrator (coordonne l''équipe) ou specialist (exécute des tâches métier)';
COMMENT ON COLUMN public.agent_deployments.agent_type IS 'Type d''agent déployé: orchestrator ou specialist';
COMMENT ON FUNCTION public.validate_crew_composition(UUID) IS 'Valide qu''une équipe a exactement 1 orchestrateur et au moins 1 spécialiste';
COMMENT ON FUNCTION public.get_crew_orchestrator(UUID) IS 'Retourne l''orchestrateur unique d''une équipe';
COMMENT ON FUNCTION public.get_crew_specialists(UUID) IS 'Retourne tous les spécialistes d''une équipe ordonnés';