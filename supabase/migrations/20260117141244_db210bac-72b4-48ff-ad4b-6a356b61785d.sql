-- Ajouter un champ pour le type d'usage des agents
ALTER TABLE agents_library 
ADD COLUMN IF NOT EXISTS usage_type TEXT DEFAULT 'both';

-- Ajouter la contrainte CHECK
ALTER TABLE agents_library 
ADD CONSTRAINT agents_library_usage_type_check 
CHECK (usage_type IN ('internal', 'client', 'both'));

-- Migrer les données existantes basé sur est_public
UPDATE agents_library SET usage_type = CASE 
  WHEN est_public = true THEN 'both'
  ELSE 'internal'
END WHERE usage_type IS NULL OR usage_type = 'both';

-- Ajouter un index pour les filtres
CREATE INDEX IF NOT EXISTS idx_agents_library_usage_type ON agents_library(usage_type);