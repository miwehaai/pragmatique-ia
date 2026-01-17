-- Add linking columns between internal and CrewAI systems
ALTER TABLE public.crews_crewai 
  ADD COLUMN IF NOT EXISTS internal_team_id UUID REFERENCES internal_agent_teams(id);

ALTER TABLE public.agents_ia 
  ADD COLUMN IF NOT EXISTS internal_agent_id UUID REFERENCES internal_agents(id);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_crews_crewai_internal_team_id ON public.crews_crewai(internal_team_id);
CREATE INDEX IF NOT EXISTS idx_agents_ia_internal_agent_id ON public.agents_ia(internal_agent_id);