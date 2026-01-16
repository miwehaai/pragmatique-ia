-- Add 'actif' column to utilisateurs_client table for managing member status
ALTER TABLE public.utilisateurs_client 
ADD COLUMN IF NOT EXISTS actif boolean NOT NULL DEFAULT true;

-- Create index for faster queries on active members
CREATE INDEX IF NOT EXISTS idx_utilisateurs_client_actif ON public.utilisateurs_client(actif);

-- Update existing records to be active
UPDATE public.utilisateurs_client SET actif = true WHERE actif IS NULL;