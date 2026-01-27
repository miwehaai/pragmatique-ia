-- ========================================
-- MIGRATION: AI Studio Refonte - Modèles GPU + Extensions agents
-- Aucune table dupliquée, extension de l'existant uniquement
-- ========================================

-- 1. Table registre des modèles GPU (centralisée, réutilisable)
CREATE TABLE IF NOT EXISTS public.gpu_models (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  nom TEXT NOT NULL,
  modality TEXT NOT NULL CHECK (modality IN ('text', 'vision', 'image', 'video', 'audio')),
  provider TEXT NOT NULL DEFAULT 'ollama',
  endpoint_base TEXT DEFAULT 'https://ollama.i-a.partners',
  model_name TEXT NOT NULL,
  default_params JSONB DEFAULT '{}',
  max_concurrent INTEGER DEFAULT 1,
  priority_weight INTEGER DEFAULT 1,
  is_active BOOLEAN DEFAULT true,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Insérer les 4 modèles GPU souverains
INSERT INTO public.gpu_models (code, nom, modality, model_name, default_params, description) VALUES
  ('mistral-7b', 'Mistral 7B', 'text', 'mistral:latest', '{"temperature": 0.7, "max_tokens": 4096, "context_window": 32000}', 'LLM principal pour le raisonnement et génération texte'),
  ('bakllava', 'BakLLaVA', 'vision', 'blackllava:latest', '{"temperature": 0.5, "max_tokens": 2048}', 'Modèle vision pour analyse d''images'),
  ('comfyui', 'ComfyUI', 'image', 'comfyui', '{"steps": 30, "cfg_scale": 7, "sampler": "euler_a"}', 'Service génération d''images via workflows'),
  ('wan-2.2', 'WAN 2.2 14B', 'video', 'wan:14b', '{"frames": 24, "duration_seconds": 5, "resolution": "720p"}', 'Modèle génération vidéo')
ON CONFLICT (code) DO NOTHING;

-- Activer RLS
ALTER TABLE public.gpu_models ENABLE ROW LEVEL SECURITY;

-- Politique lecture publique (référentiel)
CREATE POLICY "gpu_models_read_all" ON public.gpu_models FOR SELECT USING (true);

-- 2. Table de configuration modèle par agent (association, pas duplication)
CREATE TABLE IF NOT EXISTS public.agent_model_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id UUID NOT NULL REFERENCES public.agents(id) ON DELETE CASCADE,
  model_id UUID NOT NULL REFERENCES public.gpu_models(id) ON DELETE CASCADE,
  is_primary BOOLEAN DEFAULT false,
  custom_params JSONB DEFAULT '{}',
  timeout_seconds INTEGER DEFAULT 120,
  gpu_priority INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(agent_id, model_id)
);

-- RLS pour agent_model_configs
ALTER TABLE public.agent_model_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "agent_model_configs_read_all" ON public.agent_model_configs FOR SELECT USING (true);
CREATE POLICY "agent_model_configs_manage" ON public.agent_model_configs FOR ALL USING (true);

-- 3. Étendre la table agents avec les nouveaux champs (guardrails, workflow, deployment)
ALTER TABLE public.agents
  ADD COLUMN IF NOT EXISTS guardrails_config JSONB DEFAULT '{
    "forbidden_actions": [],
    "confidence_threshold": 0.8,
    "require_human_validation": false,
    "mandatory_logs": true,
    "max_autonomous_actions": 5
  }',
  ADD COLUMN IF NOT EXISTS workflow_config JSONB DEFAULT '{
    "process_type": "sequential",
    "steps": ["planification", "execution", "verification", "refinement", "output"],
    "allow_loops": true,
    "max_iterations": 3,
    "human_in_the_loop": false,
    "delegation_enabled": true
  }',
  ADD COLUMN IF NOT EXISTS deployment_config JSONB DEFAULT '{
    "environment": "sovereign",
    "concurrency_limit": 2,
    "auto_scaling": false,
    "versioning_enabled": true,
    "rollback_enabled": true
  }',
  ADD COLUMN IF NOT EXISTS knowledge_sources JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS memory_sharing TEXT DEFAULT 'private' CHECK (memory_sharing IN ('private', 'team', 'global')),
  ADD COLUMN IF NOT EXISTS video_generation_enabled BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS video_model TEXT DEFAULT 'wan:14b';

-- 4. Créer une vue pour les agents avec leurs modèles
CREATE OR REPLACE VIEW public.agents_with_models AS
SELECT 
  a.*,
  COALESCE(
    json_agg(
      json_build_object(
        'model_id', gm.id,
        'code', gm.code,
        'nom', gm.nom,
        'modality', gm.modality,
        'is_primary', amc.is_primary,
        'custom_params', amc.custom_params,
        'timeout_seconds', amc.timeout_seconds,
        'gpu_priority', amc.gpu_priority
      )
    ) FILTER (WHERE gm.id IS NOT NULL),
    '[]'
  ) AS models
FROM public.agents a
LEFT JOIN public.agent_model_configs amc ON a.id = amc.agent_id
LEFT JOIN public.gpu_models gm ON amc.model_id = gm.id
GROUP BY a.id;

-- 5. Index pour performance
CREATE INDEX IF NOT EXISTS idx_agent_model_configs_agent ON public.agent_model_configs(agent_id);
CREATE INDEX IF NOT EXISTS idx_gpu_models_modality ON public.gpu_models(modality);
CREATE INDEX IF NOT EXISTS idx_agents_parent ON public.agents(parent_agent_id);
CREATE INDEX IF NOT EXISTS idx_agents_type ON public.agents(agent_type);