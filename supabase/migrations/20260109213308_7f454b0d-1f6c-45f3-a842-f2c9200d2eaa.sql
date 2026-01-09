-- Add session timeout configuration to clients table
ALTER TABLE public.clients 
ADD COLUMN session_timeout_minutes INTEGER NOT NULL DEFAULT 30;

-- Add a comment for documentation
COMMENT ON COLUMN public.clients.session_timeout_minutes IS 'Durée d''inactivité en minutes avant déconnexion automatique (défaut: 30 min)';