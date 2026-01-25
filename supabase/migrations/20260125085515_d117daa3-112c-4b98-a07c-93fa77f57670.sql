-- Add memory and learning capabilities to agents table
ALTER TABLE public.agents
ADD COLUMN IF NOT EXISTS use_memory boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS memory_type text DEFAULT 'short_term',
ADD COLUMN IF NOT EXISTS memory_config jsonb DEFAULT '{"max_context_tokens": 4000, "retention_days": 30}'::jsonb,
ADD COLUMN IF NOT EXISTS learning_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS learning_config jsonb DEFAULT '{"auto_improve": true, "track_success_patterns": true, "adapt_to_client": true}'::jsonb;

-- Add same fields to agent_deployments for deployment-specific memory
ALTER TABLE public.agent_deployments
ADD COLUMN IF NOT EXISTS use_memory boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS memory_type text DEFAULT 'long_term',
ADD COLUMN IF NOT EXISTS memory_config jsonb DEFAULT '{"max_context_tokens": 8000, "retention_days": 90, "persist_learnings": true}'::jsonb,
ADD COLUMN IF NOT EXISTS learning_enabled boolean DEFAULT true,
ADD COLUMN IF NOT EXISTS learning_config jsonb DEFAULT '{"auto_improve": true, "track_success_patterns": true, "adapt_to_client": true}'::jsonb;

-- Create agent_learnings table to store what agents learn over time
CREATE TABLE IF NOT EXISTS public.agent_learnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES public.agents(id) ON DELETE CASCADE,
  deployment_id uuid REFERENCES public.agent_deployments(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  learning_type text NOT NULL DEFAULT 'pattern',
  category text,
  content text NOT NULL,
  context jsonb DEFAULT '{}',
  success_count integer DEFAULT 1,
  failure_count integer DEFAULT 0,
  confidence_score numeric(3,2) DEFAULT 0.5,
  is_active boolean DEFAULT true,
  source_operation_id uuid,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  expires_at timestamptz,
  CONSTRAINT learning_type_check CHECK (learning_type IN ('pattern', 'preference', 'correction', 'optimization', 'client_context'))
);

-- Create index for efficient querying of learnings
CREATE INDEX IF NOT EXISTS idx_agent_learnings_agent_id ON public.agent_learnings(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_learnings_deployment_id ON public.agent_learnings(deployment_id);
CREATE INDEX IF NOT EXISTS idx_agent_learnings_client_id ON public.agent_learnings(client_id);
CREATE INDEX IF NOT EXISTS idx_agent_learnings_active ON public.agent_learnings(is_active, confidence_score DESC);

-- Enable RLS on agent_learnings
ALTER TABLE public.agent_learnings ENABLE ROW LEVEL SECURITY;

-- RLS policies for agent_learnings (admin-only for now)
CREATE POLICY "Admins can manage agent learnings"
ON public.agent_learnings FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Create agent_memory_sessions table for conversation context
CREATE TABLE IF NOT EXISTS public.agent_memory_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES public.agents(id) ON DELETE CASCADE,
  deployment_id uuid REFERENCES public.agent_deployments(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE SET NULL,
  user_identifier text,
  session_type text DEFAULT 'conversation',
  messages jsonb DEFAULT '[]',
  context_summary text,
  metadata jsonb DEFAULT '{}',
  started_at timestamptz DEFAULT now(),
  last_activity_at timestamptz DEFAULT now(),
  expires_at timestamptz DEFAULT (now() + interval '24 hours'),
  is_active boolean DEFAULT true
);

-- Indexes for memory sessions
CREATE INDEX IF NOT EXISTS idx_agent_memory_sessions_agent ON public.agent_memory_sessions(agent_id, is_active);
CREATE INDEX IF NOT EXISTS idx_agent_memory_sessions_deployment ON public.agent_memory_sessions(deployment_id, is_active);
CREATE INDEX IF NOT EXISTS idx_agent_memory_sessions_user ON public.agent_memory_sessions(user_identifier, is_active);

-- Enable RLS
ALTER TABLE public.agent_memory_sessions ENABLE ROW LEVEL SECURITY;

-- RLS policy for memory sessions
CREATE POLICY "Admins can manage memory sessions"
ON public.agent_memory_sessions FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles 
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Function to update learnings timestamp
CREATE OR REPLACE FUNCTION public.update_agent_learning_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Trigger for auto-updating timestamps
DROP TRIGGER IF EXISTS update_agent_learnings_timestamp ON public.agent_learnings;
CREATE TRIGGER update_agent_learnings_timestamp
BEFORE UPDATE ON public.agent_learnings
FOR EACH ROW
EXECUTE FUNCTION public.update_agent_learning_timestamp();

-- Comment for documentation
COMMENT ON TABLE public.agent_learnings IS 'Stores persistent learnings and adaptations that agents develop over time through usage';
COMMENT ON TABLE public.agent_memory_sessions IS 'Stores conversation context and memory sessions for agents to maintain continuity';
COMMENT ON COLUMN public.agents.use_memory IS 'Whether the agent uses memory to remember context across interactions';
COMMENT ON COLUMN public.agents.learning_enabled IS 'Whether the agent can learn and adapt from interactions';