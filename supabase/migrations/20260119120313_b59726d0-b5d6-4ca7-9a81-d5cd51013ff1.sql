-- Ajouter les colonnes pour le mode hybride Ollama/Lovable AI
ALTER TABLE company_settings 
ADD COLUMN IF NOT EXISTS ollama_vision_model TEXT DEFAULT 'llava:13b',
ADD COLUMN IF NOT EXISTS ai_provider TEXT DEFAULT 'ollama' CHECK (ai_provider IN ('ollama', 'lovable', 'hybrid'));

-- Mettre à jour les paramètres existants
UPDATE company_settings 
SET ai_provider = 'hybrid',
    ollama_vision_model = 'llava:13b'
WHERE ollama_central_enabled = true;

COMMENT ON COLUMN company_settings.ollama_vision_model IS 'Modèle Ollama pour l''analyse d''images (ex: llava, gemma3)';
COMMENT ON COLUMN company_settings.ai_provider IS 'Mode IA: ollama (local), lovable (cloud), hybrid (local + cloud pour images)';