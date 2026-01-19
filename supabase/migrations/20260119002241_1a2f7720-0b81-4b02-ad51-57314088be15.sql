-- ==========================================
-- UNIFICATION DES TABLES AGENTS ET CREWS
-- ==========================================

-- ÉTAPE 1: Ajouter la colonne nom_agent à agents si elle n'existe pas (pour compatibilité)
ALTER TABLE agents ADD COLUMN IF NOT EXISTS nom_agent TEXT;

-- Synchroniser nom_agent avec nom pour les enregistrements existants
UPDATE agents SET nom_agent = nom WHERE nom_agent IS NULL AND nom IS NOT NULL;

-- ÉTAPE 2: Migrer les données de crews_crewai vers crews (si pas déjà présentes)
INSERT INTO crews (
  id, nom, client_id, description, process, is_verbose, use_memory, usage_type, actif, created_at, updated_at
)
SELECT 
  id, nom_crew, client_id, description, process, is_verbose, use_memory, 
  COALESCE(usage_type, 'external'), actif, created_at, updated_at
FROM crews_crewai cc
WHERE NOT EXISTS (
  SELECT 1 FROM crews c WHERE c.id = cc.id
)
ON CONFLICT (id) DO NOTHING;

-- ÉTAPE 3: Ajouter la colonne nom_crew à crews pour compatibilité avec le code existant
ALTER TABLE crews ADD COLUMN IF NOT EXISTS nom_crew TEXT;
UPDATE crews SET nom_crew = nom WHERE nom_crew IS NULL AND nom IS NOT NULL;

-- ÉTAPE 4: Supprimer les contraintes FK avant de supprimer agents_library
ALTER TABLE client_deployed_agents DROP CONSTRAINT IF EXISTS client_deployed_agents_library_agent_id_fkey;

-- ÉTAPE 5: Ajouter une nouvelle FK vers agents
ALTER TABLE client_deployed_agents 
ADD CONSTRAINT client_deployed_agents_library_agent_id_fkey 
FOREIGN KEY (library_agent_id) REFERENCES agents(id) ON DELETE SET NULL;

-- ÉTAPE 6: Supprimer agents_library (elle est vide de toute façon)
DROP TABLE IF EXISTS agents_library CASCADE;