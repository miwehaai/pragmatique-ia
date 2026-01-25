-- Fix search_path for the function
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
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;