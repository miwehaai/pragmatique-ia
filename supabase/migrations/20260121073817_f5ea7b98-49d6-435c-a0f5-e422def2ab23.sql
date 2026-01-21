-- Ajout des colonnes de configuration multimodale dans company_settings
ALTER TABLE company_settings 
ADD COLUMN IF NOT EXISTS comfyui_endpoint TEXT DEFAULT 'https://comfyui.i-a.partners',
ADD COLUMN IF NOT EXISTS comfyui_enabled BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS comfyui_workflow_default TEXT DEFAULT 'txt2img',
ADD COLUMN IF NOT EXISTS blackllava_model TEXT DEFAULT 'blackllava:latest',
ADD COLUMN IF NOT EXISTS orchestrator_endpoint TEXT DEFAULT 'https://orchestrator.i-a.partners',
ADD COLUMN IF NOT EXISTS orchestrator_enabled BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS multimodal_enabled BOOLEAN DEFAULT true;