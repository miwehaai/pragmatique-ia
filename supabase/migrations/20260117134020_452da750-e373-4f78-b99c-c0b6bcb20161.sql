-- Ajouter la colonne human_input pour indiquer les tâches nécessitant une validation humaine
ALTER TABLE public.tasks_crewai 
ADD COLUMN IF NOT EXISTS human_input BOOLEAN DEFAULT FALSE;

-- Commenter la colonne pour la documentation
COMMENT ON COLUMN public.tasks_crewai.human_input IS 'Indique si cette tâche nécessite une validation/intervention humaine avant de continuer';