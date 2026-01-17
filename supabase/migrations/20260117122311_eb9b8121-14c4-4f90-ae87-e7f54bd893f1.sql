-- Add Ollama central server configuration to company_settings
ALTER TABLE public.company_settings 
ADD COLUMN IF NOT EXISTS ollama_central_endpoint TEXT DEFAULT 'https://ollama.i-a.partners';

ALTER TABLE public.company_settings 
ADD COLUMN IF NOT EXISTS ollama_central_model TEXT DEFAULT 'mistral';

ALTER TABLE public.company_settings 
ADD COLUMN IF NOT EXISTS ollama_central_enabled BOOLEAN DEFAULT true;