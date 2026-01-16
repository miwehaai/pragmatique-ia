-- =============================================
-- PHASE 1: Migration CrewAI + Ollama
-- =============================================

-- 1.1 Configuration serveur client (ajout colonnes clients)
ALTER TABLE public.clients 
  ADD COLUMN IF NOT EXISTS crewai_endpoint text,
  ADD COLUMN IF NOT EXISTS crewai_cert_client text,
  ADD COLUMN IF NOT EXISTS crewai_cert_ca text,
  ADD COLUMN IF NOT EXISTS crewai_key_client_secret text,
  ADD COLUMN IF NOT EXISTS ollama_model text DEFAULT 'mistral';

-- 1.2 Enrichissement table agents_ia pour CrewAI
ALTER TABLE public.agents_ia 
  ADD COLUMN IF NOT EXISTS role_crewai text,
  ADD COLUMN IF NOT EXISTS goal_crewai text,
  ADD COLUMN IF NOT EXISTS backstory_crewai text,
  ADD COLUMN IF NOT EXISTS tools_crewai jsonb DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS allow_delegation boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS max_iter integer DEFAULT 15,
  ADD COLUMN IF NOT EXISTS max_rpm integer,
  ADD COLUMN IF NOT EXISTS config_crewai jsonb DEFAULT '{}';

-- 1.3 Table crews_crewai (verbose -> is_verbose, memory -> use_memory)
CREATE TABLE IF NOT EXISTS public.crews_crewai (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  nom_crew text NOT NULL,
  description text,
  process text DEFAULT 'sequential' CHECK (process IN ('sequential', 'hierarchical')),
  is_verbose boolean DEFAULT false,
  use_memory boolean DEFAULT false,
  config jsonb DEFAULT '{}',
  actif boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_crews_crewai_client_id ON public.crews_crewai(client_id);

-- 1.4 Table de liaison crew-agents (many-to-many)
CREATE TABLE IF NOT EXISTS public.crew_agents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crew_id uuid NOT NULL REFERENCES public.crews_crewai(id) ON DELETE CASCADE,
  agent_id uuid NOT NULL REFERENCES public.agents_ia(id) ON DELETE CASCADE,
  ordre integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(crew_id, agent_id)
);

CREATE INDEX IF NOT EXISTS idx_crew_agents_crew_id ON public.crew_agents(crew_id);
CREATE INDEX IF NOT EXISTS idx_crew_agents_agent_id ON public.crew_agents(agent_id);

-- 1.5 Table tasks_crewai
CREATE TABLE IF NOT EXISTS public.tasks_crewai (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crew_id uuid NOT NULL REFERENCES public.crews_crewai(id) ON DELETE CASCADE,
  agent_id uuid REFERENCES public.agents_ia(id) ON DELETE SET NULL,
  nom_task text NOT NULL,
  description text NOT NULL,
  expected_output text,
  context_task_ids uuid[] DEFAULT '{}',
  ordre integer DEFAULT 0,
  async_execution boolean DEFAULT false,
  config jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_tasks_crewai_crew_id ON public.tasks_crewai(crew_id);
CREATE INDEX IF NOT EXISTS idx_tasks_crewai_agent_id ON public.tasks_crewai(agent_id);

-- 1.6 Table executions_crewai (historique)
CREATE TABLE IF NOT EXISTS public.executions_crewai (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  crew_id uuid NOT NULL REFERENCES public.crews_crewai(id) ON DELETE CASCADE,
  client_id uuid NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  utilisateur_id uuid REFERENCES public.utilisateurs_client(id) ON DELETE SET NULL,
  inputs jsonb NOT NULL DEFAULT '{}',
  outputs jsonb,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled')),
  error_message text,
  logs jsonb DEFAULT '[]',
  started_at timestamptz,
  completed_at timestamptz,
  duration_ms integer,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_executions_crewai_crew_id ON public.executions_crewai(crew_id);
CREATE INDEX IF NOT EXISTS idx_executions_crewai_client_id ON public.executions_crewai(client_id);
CREATE INDEX IF NOT EXISTS idx_executions_crewai_status ON public.executions_crewai(status);

-- 1.7 Enable RLS
ALTER TABLE public.crews_crewai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crew_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks_crewai ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.executions_crewai ENABLE ROW LEVEL SECURITY;

-- 1.8 RLS Policies pour crews_crewai
CREATE POLICY "Admin full access to crews" ON public.crews_crewai
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Clients can view their crews" ON public.crews_crewai
  FOR SELECT USING (client_id = public.get_user_client_id());

-- 1.9 RLS Policies pour crew_agents
CREATE POLICY "Admin full access to crew_agents" ON public.crew_agents
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Clients can view their crew_agents" ON public.crew_agents
  FOR SELECT USING (
    crew_id IN (SELECT id FROM public.crews_crewai WHERE client_id = public.get_user_client_id())
  );

-- 1.10 RLS Policies pour tasks_crewai
CREATE POLICY "Admin full access to tasks" ON public.tasks_crewai
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Clients can view their tasks" ON public.tasks_crewai
  FOR SELECT USING (
    crew_id IN (SELECT id FROM public.crews_crewai WHERE client_id = public.get_user_client_id())
  );

-- 1.11 RLS Policies pour executions_crewai
CREATE POLICY "Admin full access to executions" ON public.executions_crewai
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "Clients can view their executions" ON public.executions_crewai
  FOR SELECT USING (client_id = public.get_user_client_id());

CREATE POLICY "Clients can insert executions" ON public.executions_crewai
  FOR INSERT WITH CHECK (client_id = public.get_user_client_id());

-- 1.12 Trigger updated_at pour crews_crewai
CREATE TRIGGER update_crews_crewai_updated_at
  BEFORE UPDATE ON public.crews_crewai
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 1.13 Enable realtime for executions (for live progress)
ALTER PUBLICATION supabase_realtime ADD TABLE public.executions_crewai;