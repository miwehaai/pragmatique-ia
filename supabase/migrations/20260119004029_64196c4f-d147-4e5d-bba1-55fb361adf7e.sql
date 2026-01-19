
-- Corriger la vue pour éviter le SECURITY DEFINER
DROP VIEW IF EXISTS public.agents_hierarchie;

CREATE VIEW public.agents_hierarchie AS
SELECT 
  a.*,
  p.nom as parent_nom,
  p.prenom as parent_prenom,
  COALESCE(
    (SELECT COUNT(*) FROM public.agents sa WHERE sa.parent_agent_id = a.id),
    0
  )::integer as nombre_sous_agents
FROM public.agents a
LEFT JOIN public.agents p ON a.parent_agent_id = p.id;

-- Supprimer la colonne source_agent_id qui crée l'ambiguïté
ALTER TABLE public.crew_members DROP COLUMN IF EXISTS source_agent_id;
