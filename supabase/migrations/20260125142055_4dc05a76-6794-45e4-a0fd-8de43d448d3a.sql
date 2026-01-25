-- Table pour lier les sous-agents aux déploiements d'agents
CREATE TABLE IF NOT EXISTS public.deployment_sub_agents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  deployment_id UUID NOT NULL REFERENCES public.agent_deployments(id) ON DELETE CASCADE,
  sub_agent_id UUID NOT NULL REFERENCES public.sub_agents(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT true,
  priority INTEGER DEFAULT 1,
  custom_instructions TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(deployment_id, sub_agent_id)
);

-- Enable RLS
ALTER TABLE public.deployment_sub_agents ENABLE ROW LEVEL SECURITY;

-- Policies for admins
CREATE POLICY "Admin full access on deployment_sub_agents" 
ON public.deployment_sub_agents 
FOR ALL 
USING (true);

-- Index for fast lookups
CREATE INDEX idx_deployment_sub_agents_deployment ON public.deployment_sub_agents(deployment_id);
CREATE INDEX idx_deployment_sub_agents_sub_agent ON public.deployment_sub_agents(sub_agent_id);

-- Function to auto-copy sub-agents when creating an agent_deployment
CREATE OR REPLACE FUNCTION public.copy_sub_agents_to_deployment()
RETURNS TRIGGER AS $$
BEGIN
  -- Copy all active sub-agent links from the source agent to the new deployment
  INSERT INTO public.deployment_sub_agents (deployment_id, sub_agent_id, is_active, priority, custom_instructions)
  SELECT 
    NEW.id,
    asa.sub_agent_id,
    asa.is_active,
    asa.priority,
    asa.custom_instructions
  FROM public.agent_sub_agents asa
  WHERE asa.agent_id = NEW.source_agent_id
    AND asa.is_active = true;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to auto-copy on insert
CREATE TRIGGER trg_copy_sub_agents_on_deployment
AFTER INSERT ON public.agent_deployments
FOR EACH ROW
EXECUTE FUNCTION public.copy_sub_agents_to_deployment();