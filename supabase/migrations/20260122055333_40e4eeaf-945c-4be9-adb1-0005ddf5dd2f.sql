-- Table pour contrôler les délégations de l'orchestrateur vers les spécialistes
CREATE TABLE public.orchestrator_delegations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  orchestrator_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  specialist_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  enabled BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 0,
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(orchestrator_id, specialist_id)
);

-- Index pour performance
CREATE INDEX idx_orchestrator_delegations_orchestrator ON public.orchestrator_delegations(orchestrator_id);
CREATE INDEX idx_orchestrator_delegations_specialist ON public.orchestrator_delegations(specialist_id);

-- RLS
ALTER TABLE public.orchestrator_delegations ENABLE ROW LEVEL SECURITY;

-- Policy admin full access
CREATE POLICY "Admins manage orchestrator delegations" 
ON public.orchestrator_delegations 
FOR ALL 
USING (true);

-- Trigger updated_at
CREATE TRIGGER update_orchestrator_delegations_updated_at
BEFORE UPDATE ON public.orchestrator_delegations
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insérer les délégations initiales (Alex vers tous les spécialistes actifs)
INSERT INTO public.orchestrator_delegations (orchestrator_id, specialist_id, enabled, priority)
SELECT 
  o.id as orchestrator_id,
  s.id as specialist_id,
  true as enabled,
  ROW_NUMBER() OVER (ORDER BY s.nom) as priority
FROM public.agents o
CROSS JOIN public.agents s
WHERE o.agent_type = 'orchestrator' 
  AND o.actif = true
  AND s.agent_type = 'specialist'
  AND s.actif = true
  AND o.id != s.id;