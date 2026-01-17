-- =====================================================
-- UNIFIED AI ARCHITECTURE - CONSOLIDATED TABLES
-- =====================================================

-- 1. CREATE UNIFIED AGENTS TABLE
CREATE TABLE public.agents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  -- Identity
  nom TEXT NOT NULL,
  prenom TEXT,
  description TEXT,
  categorie TEXT DEFAULT 'assistant',
  icon_name TEXT DEFAULT 'Bot',
  
  -- CrewAI Configuration
  role_crewai TEXT,
  goal_crewai TEXT,
  backstory_crewai TEXT,
  instructions TEXT,
  tools_crewai JSONB DEFAULT '[]'::jsonb,
  allow_delegation BOOLEAN DEFAULT false,
  max_iter INTEGER DEFAULT 15,
  max_rpm INTEGER,
  config_crewai JSONB DEFAULT '{}'::jsonb,
  
  -- Metadata
  mission TEXT,
  limites TEXT,
  sources_donnees TEXT,
  version TEXT DEFAULT '1.0',
  
  -- Usage & Status
  usage_type TEXT NOT NULL DEFAULT 'interne' CHECK (usage_type IN ('interne', 'externe', 'mixte')),
  actif BOOLEAN DEFAULT true,
  est_template BOOLEAN DEFAULT false,
  est_public BOOLEAN DEFAULT false,
  
  -- Relations
  created_by UUID,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. CREATE UNIFIED CREWS TABLE
CREATE TABLE public.crews (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  -- Identity
  nom TEXT NOT NULL,
  description TEXT,
  objectif TEXT,
  
  -- CrewAI Configuration
  process TEXT DEFAULT 'sequential' CHECK (process IN ('sequential', 'hierarchical')),
  is_verbose BOOLEAN DEFAULT false,
  use_memory BOOLEAN DEFAULT false,
  config JSONB DEFAULT '{}'::jsonb,
  
  -- LLM Configuration
  ollama_endpoint TEXT,
  ollama_model TEXT DEFAULT 'llama3.2',
  
  -- Usage & Status
  usage_type TEXT NOT NULL DEFAULT 'interne' CHECK (usage_type IN ('interne', 'externe', 'mixte')),
  actif BOOLEAN DEFAULT true,
  
  -- Deployment target (for mixte/externe)
  client_id UUID REFERENCES public.clients(id),
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. CREATE UNIFIED TASKS TABLE
CREATE TABLE public.tasks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  -- Relations
  crew_id UUID NOT NULL REFERENCES public.crews(id) ON DELETE CASCADE,
  agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  
  -- Task Configuration
  nom TEXT NOT NULL,
  description TEXT NOT NULL,
  expected_output TEXT,
  
  -- Execution settings
  async_execution BOOLEAN DEFAULT false,
  human_input BOOLEAN DEFAULT false,
  ordre INTEGER DEFAULT 0,
  actif BOOLEAN DEFAULT true,
  
  -- Timestamps
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. CREATE CREW_MEMBERS JUNCTION TABLE (replaces crew_agents)
CREATE TABLE public.crew_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  crew_id UUID NOT NULL REFERENCES public.crews(id) ON DELETE CASCADE,
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  ordre INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(crew_id, agent_id)
);

-- 5. ENHANCED AGENT_DEPLOYMENTS TABLE
ALTER TABLE public.agent_deployments
  ADD COLUMN IF NOT EXISTS deployment_target TEXT DEFAULT 'serveur_aipartners' CHECK (deployment_target IN ('serveur_client', 'serveur_aipartners')),
  ADD COLUMN IF NOT EXISTS auth_type TEXT DEFAULT 'basic' CHECK (auth_type IN ('basic', 'client_integration', 'oauth')),
  ADD COLUMN IF NOT EXISTS endpoint_url TEXT,
  ADD COLUMN IF NOT EXISTS auth_config JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS source_agent_id UUID REFERENCES public.agents(id),
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- 6. EXECUTIONS TABLE FOR UNIFIED CREWS
CREATE TABLE public.executions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  crew_id UUID NOT NULL REFERENCES public.crews(id) ON DELETE CASCADE,
  
  -- Status
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled', 'awaiting_human')),
  
  -- Data
  inputs JSONB DEFAULT '{}'::jsonb,
  outputs JSONB,
  error_message TEXT,
  logs JSONB DEFAULT '[]'::jsonb,
  
  -- Progress
  tasks_completed INTEGER DEFAULT 0,
  tasks_total INTEGER DEFAULT 0,
  
  -- Human input handling
  human_input_required BOOLEAN DEFAULT false,
  human_input_response TEXT,
  human_input_responded_at TIMESTAMPTZ,
  
  -- Timing
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  execution_time_ms INTEGER,
  
  -- Metadata
  triggered_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. ENABLE RLS ON NEW TABLES
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crew_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.executions ENABLE ROW LEVEL SECURITY;

-- 8. CREATE RLS POLICIES (Admin full access for now)
CREATE POLICY "Admin full access on agents" ON public.agents FOR ALL USING (true);
CREATE POLICY "Admin full access on crews" ON public.crews FOR ALL USING (true);
CREATE POLICY "Admin full access on tasks" ON public.tasks FOR ALL USING (true);
CREATE POLICY "Admin full access on crew_members" ON public.crew_members FOR ALL USING (true);
CREATE POLICY "Admin full access on executions" ON public.executions FOR ALL USING (true);

-- 9. CREATE INDEXES
CREATE INDEX idx_agents_usage_type ON public.agents(usage_type);
CREATE INDEX idx_agents_actif ON public.agents(actif);
CREATE INDEX idx_crews_usage_type ON public.crews(usage_type);
CREATE INDEX idx_crews_client_id ON public.crews(client_id);
CREATE INDEX idx_tasks_crew_id ON public.tasks(crew_id);
CREATE INDEX idx_tasks_agent_id ON public.tasks(agent_id);
CREATE INDEX idx_crew_members_crew_id ON public.crew_members(crew_id);
CREATE INDEX idx_crew_members_agent_id ON public.crew_members(agent_id);
CREATE INDEX idx_executions_crew_id ON public.executions(crew_id);
CREATE INDEX idx_executions_status ON public.executions(status);

-- 10. CREATE UPDATE TRIGGERS
CREATE TRIGGER update_agents_updated_at
  BEFORE UPDATE ON public.agents
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_crews_updated_at
  BEFORE UPDATE ON public.crews
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- 11. ENABLE REALTIME FOR EXECUTIONS
ALTER PUBLICATION supabase_realtime ADD TABLE public.executions;