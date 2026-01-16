-- 1. Corriger la politique trop permissive sur company_settings
-- Supprimer la politique publique
DROP POLICY IF EXISTS "Lecture publique des paramètres entreprise" ON company_settings;

-- Créer une politique restrictive pour les utilisateurs authentifiés uniquement
CREATE POLICY "Authenticated users can read company settings"
ON company_settings FOR SELECT
USING (auth.uid() IS NOT NULL);

-- 2. Recréer la vue clients_vue_partenaires sans SECURITY DEFINER
DROP VIEW IF EXISTS clients_vue_partenaires;

CREATE VIEW clients_vue_partenaires AS
SELECT 
    id,
    nom_entreprise,
    secteur_activite,
    created_at,
    apporteur_id
FROM clients c
WHERE apporteur_id IS NOT NULL;

-- Accorder les permissions sur la vue
GRANT SELECT ON clients_vue_partenaires TO authenticated;