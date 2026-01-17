-- Add usage_type column to crews_crewai table
ALTER TABLE public.crews_crewai 
ADD COLUMN usage_type TEXT DEFAULT 'interne' 
CHECK (usage_type IN ('interne', 'externe', 'mixte'));

-- Add comment for documentation
COMMENT ON COLUMN public.crews_crewai.usage_type IS 'Type d''usage de l''équipe: interne, externe, ou mixte (les deux)';