-- ============================================
-- SYSTÈME D'AGENTS IA INTERNES
-- ============================================

-- Table des équipes d'agents internes
CREATE TABLE public.internal_agent_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nom VARCHAR(255) NOT NULL,
  description TEXT,
  objectif TEXT,
  actif BOOLEAN DEFAULT TRUE,
  process VARCHAR(50) DEFAULT 'sequential' CHECK (process IN ('sequential', 'hierarchical')),
  is_verbose BOOLEAN DEFAULT FALSE,
  use_memory BOOLEAN DEFAULT FALSE,
  ollama_endpoint VARCHAR(500),
  ollama_model VARCHAR(100) DEFAULT 'llama3.2',
  config JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Table des agents IA internes (basés sur la bibliothèque)
CREATE TABLE public.internal_agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID REFERENCES internal_agent_teams(id) ON DELETE CASCADE,
  library_agent_id UUID REFERENCES agents_library(id),
  nom_agent VARCHAR(255) NOT NULL,
  role_crewai VARCHAR(255),
  goal_crewai TEXT,
  backstory_crewai TEXT,
  instructions TEXT,
  tools_crewai JSONB DEFAULT '[]',
  allow_delegation BOOLEAN DEFAULT FALSE,
  max_iter INTEGER DEFAULT 15,
  max_rpm INTEGER,
  config_crewai JSONB DEFAULT '{}',
  ordre INTEGER DEFAULT 0,
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Table des tâches des agents internes
CREATE TABLE public.internal_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID REFERENCES internal_agent_teams(id) ON DELETE CASCADE NOT NULL,
  agent_id UUID REFERENCES internal_agents(id) ON DELETE SET NULL,
  nom_task VARCHAR(255) NOT NULL,
  description TEXT NOT NULL,
  expected_output TEXT,
  context_task_ids UUID[] DEFAULT '{}',
  ordre INTEGER DEFAULT 0,
  async_execution BOOLEAN DEFAULT FALSE,
  human_input BOOLEAN DEFAULT FALSE,
  actif BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Table des exécutions des équipes internes
CREATE TABLE public.internal_executions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID REFERENCES internal_agent_teams(id) ON DELETE CASCADE NOT NULL,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed', 'cancelled', 'awaiting_human')),
  inputs JSONB DEFAULT '{}',
  outputs JSONB,
  error_message TEXT,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  execution_time_ms INTEGER,
  tasks_completed INTEGER DEFAULT 0,
  tasks_total INTEGER DEFAULT 0,
  current_task_id UUID REFERENCES internal_tasks(id),
  human_input_required BOOLEAN DEFAULT FALSE,
  human_input_task_id UUID REFERENCES internal_tasks(id),
  human_input_response TEXT,
  human_input_responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Table des KPI pour les agents internes
CREATE TABLE public.internal_agent_kpi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID REFERENCES internal_agents(id) ON DELETE CASCADE,
  team_id UUID REFERENCES internal_agent_teams(id) ON DELETE CASCADE,
  date DATE NOT NULL DEFAULT CURRENT_DATE,
  executions_count INTEGER DEFAULT 0,
  executions_success INTEGER DEFAULT 0,
  executions_failed INTEGER DEFAULT 0,
  avg_execution_time_ms INTEGER,
  total_tokens_used INTEGER DEFAULT 0,
  tasks_completed INTEGER DEFAULT 0,
  tasks_requiring_human INTEGER DEFAULT 0,
  human_approvals_given INTEGER DEFAULT 0,
  human_rejections_given INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(agent_id, date),
  UNIQUE(team_id, date)
);

-- Index pour les performances
CREATE INDEX idx_internal_agents_team ON internal_agents(team_id);
CREATE INDEX idx_internal_tasks_team ON internal_tasks(team_id);
CREATE INDEX idx_internal_executions_team ON internal_executions(team_id);
CREATE INDEX idx_internal_executions_status ON internal_executions(status);
CREATE INDEX idx_internal_agent_kpi_date ON internal_agent_kpi(date);

-- Enable RLS
ALTER TABLE internal_agent_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_agent_kpi ENABLE ROW LEVEL SECURITY;

-- Policies for admin access only
CREATE POLICY "Admin can manage internal teams"
  ON internal_agent_teams FOR ALL
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admin can manage internal agents"
  ON internal_agents FOR ALL
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admin can manage internal tasks"
  ON internal_tasks FOR ALL
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admin can manage internal executions"
  ON internal_executions FOR ALL
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Admin can manage internal KPI"
  ON internal_agent_kpi FOR ALL
  USING (EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin'));

-- Function to update updated_at
CREATE OR REPLACE FUNCTION update_internal_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_internal_agent_teams_updated_at
  BEFORE UPDATE ON internal_agent_teams
  FOR EACH ROW EXECUTE FUNCTION update_internal_updated_at();

CREATE TRIGGER update_internal_agents_updated_at
  BEFORE UPDATE ON internal_agents
  FOR EACH ROW EXECUTE FUNCTION update_internal_updated_at();

CREATE TRIGGER update_internal_tasks_updated_at
  BEFORE UPDATE ON internal_tasks
  FOR EACH ROW EXECUTE FUNCTION update_internal_updated_at();

CREATE TRIGGER update_internal_executions_updated_at
  BEFORE UPDATE ON internal_executions
  FOR EACH ROW EXECUTE FUNCTION update_internal_updated_at();