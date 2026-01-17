-- Ajouter le champ prénom aux agents IA
ALTER TABLE public.agents_ia ADD COLUMN IF NOT EXISTS prenom VARCHAR(50);
COMMENT ON COLUMN public.agents_ia.prenom IS 'Prénom personnalisé de l''agent IA';

-- Ajouter le champ prénom à la library aussi
ALTER TABLE public.agents_library ADD COLUMN IF NOT EXISTS prenom VARCHAR(50);
COMMENT ON COLUMN public.agents_library.prenom IS 'Prénom personnalisé de l''agent IA';