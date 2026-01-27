-- Associer le modèle texte (Mistral 7B) à tous les agents existants comme modèle primaire
INSERT INTO agent_model_configs (agent_id, model_id, is_primary, gpu_priority, timeout_seconds, custom_params)
SELECT 
  a.id,
  gm.id,
  true,
  CASE WHEN a.agent_type = 'orchestrator' THEN 1 ELSE 2 END,
  120,
  jsonb_build_object('temperature', 0.7, 'max_tokens', 4096)
FROM agents a
CROSS JOIN gpu_models gm
WHERE gm.code = 'mistral-7b'
  AND a.actif = true
  AND NOT EXISTS (
    SELECT 1 FROM agent_model_configs amc 
    WHERE amc.agent_id = a.id AND amc.model_id = gm.id
  );

-- Associer le modèle vision (BakLLaVA) aux agents avec vision_enabled
INSERT INTO agent_model_configs (agent_id, model_id, is_primary, gpu_priority, timeout_seconds, custom_params)
SELECT 
  a.id,
  gm.id,
  false,
  3,
  180,
  jsonb_build_object('temperature', 0.5, 'max_tokens', 2048)
FROM agents a
CROSS JOIN gpu_models gm
WHERE gm.code = 'bakllava'
  AND a.vision_enabled = true
  AND NOT EXISTS (
    SELECT 1 FROM agent_model_configs amc 
    WHERE amc.agent_id = a.id AND amc.model_id = gm.id
  );

-- Associer le modèle image (ComfyUI) aux agents avec image_generation_enabled
INSERT INTO agent_model_configs (agent_id, model_id, is_primary, gpu_priority, timeout_seconds, custom_params)
SELECT 
  a.id,
  gm.id,
  false,
  4,
  300,
  jsonb_build_object('quality', 'high', 'steps', 30)
FROM agents a
CROSS JOIN gpu_models gm
WHERE gm.code = 'comfyui'
  AND a.image_generation_enabled = true
  AND NOT EXISTS (
    SELECT 1 FROM agent_model_configs amc 
    WHERE amc.agent_id = a.id AND amc.model_id = gm.id
  );

-- Associer le modèle vidéo (WAN 2.2) aux agents avec video_generation_enabled
INSERT INTO agent_model_configs (agent_id, model_id, is_primary, gpu_priority, timeout_seconds, custom_params)
SELECT 
  a.id,
  gm.id,
  false,
  5,
  600,
  jsonb_build_object('quality', 'medium', 'duration_seconds', 10)
FROM agents a
CROSS JOIN gpu_models gm
WHERE gm.code = 'wan-2.2'
  AND a.video_generation_enabled = true
  AND NOT EXISTS (
    SELECT 1 FROM agent_model_configs amc 
    WHERE amc.agent_id = a.id AND amc.model_id = gm.id
  );

-- Mettre à jour les agents qui n'ont pas encore de workflow_config avec des valeurs par défaut
UPDATE agents
SET workflow_config = jsonb_build_object(
  'process_type', 'sequential',
  'steps', ARRAY['planification', 'execution', 'verification', 'refinement', 'output'],
  'allow_loops', true,
  'max_iterations', 3,
  'human_in_the_loop', false,
  'delegation_enabled', CASE WHEN agent_type = 'orchestrator' THEN true ELSE false END
)
WHERE workflow_config IS NULL OR workflow_config = '{}'::jsonb;

-- Mettre à jour les agents qui n'ont pas de deployment_config
UPDATE agents
SET deployment_config = jsonb_build_object(
  'environment', 'sovereign',
  'concurrency_limit', CASE WHEN agent_type = 'orchestrator' THEN 3 ELSE 2 END,
  'auto_scaling', false,
  'versioning_enabled', true,
  'rollback_enabled', true
)
WHERE deployment_config IS NULL OR deployment_config = '{}'::jsonb;

-- Mettre à jour les agents qui n'ont pas de guardrails_config
UPDATE agents
SET guardrails_config = jsonb_build_object(
  'forbidden_actions', ARRAY[]::text[],
  'confidence_threshold', 0.8,
  'require_human_validation', CASE WHEN agent_type = 'orchestrator' THEN false ELSE true END,
  'mandatory_logs', true,
  'max_autonomous_actions', CASE WHEN agent_type = 'orchestrator' THEN 10 ELSE 5 END
)
WHERE guardrails_config IS NULL OR guardrails_config = '{}'::jsonb;