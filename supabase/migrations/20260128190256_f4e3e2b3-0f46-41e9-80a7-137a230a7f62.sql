-- Supprimer les anciennes politiques
DROP POLICY IF EXISTS "Admins can manage all crew_deployments" ON crew_deployments;
DROP POLICY IF EXISTS "Clients can view their own crew_deployments" ON crew_deployments;

-- Créer une fonction helper pour vérifier le rôle admin (si pas déjà existante)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = auth.uid()
      AND role = 'admin'
  )
$$;

-- Politique SELECT pour les admins - voir TOUS les déploiements (internes et externes)
CREATE POLICY "Admins can view all crew_deployments" 
ON crew_deployments 
FOR SELECT 
USING (public.is_admin());

-- Politique SELECT pour les clients - voir leurs propres déploiements
CREATE POLICY "Clients can view their own crew_deployments" 
ON crew_deployments 
FOR SELECT 
USING (
  client_id IN (
    SELECT client_id FROM utilisateurs_client WHERE user_id = auth.uid()
  )
);

-- Politique INSERT/UPDATE/DELETE pour les admins uniquement
CREATE POLICY "Admins can manage crew_deployments" 
ON crew_deployments 
FOR ALL 
USING (public.is_admin())
WITH CHECK (public.is_admin());