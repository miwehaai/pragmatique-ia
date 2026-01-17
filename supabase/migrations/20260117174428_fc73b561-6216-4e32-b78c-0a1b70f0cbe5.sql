-- Fix Security Issue 1: clients_vue_partenaires needs security_invoker=on
-- This ensures RLS policies of the querying user are enforced, not the view owner

DROP VIEW IF EXISTS public.clients_vue_partenaires;

CREATE VIEW public.clients_vue_partenaires
WITH (security_invoker=on) AS
SELECT 
    id,
    nom_entreprise,
    secteur_activite,
    created_at,
    apporteur_id
FROM public.clients c
WHERE apporteur_id IS NOT NULL;

-- Grant necessary permissions
GRANT SELECT ON public.clients_vue_partenaires TO authenticated;

-- Fix Security Issue 2: Strengthen utilisateurs_client RLS policies
-- The current policy allows client admins to see all users in their org, 
-- but we should also restrict what fields are visible to non-admins

-- Drop the existing overly permissive policy
DROP POLICY IF EXISTS "Users can view own profile or admins can view org users" ON public.utilisateurs_client;

-- Create more restrictive policies:

-- 1. Users can always see their own profile
CREATE POLICY "Users can view their own profile"
ON public.utilisateurs_client
FOR SELECT
USING (user_id = auth.uid());

-- 2. Client admins can view users in their organization (but not sensitive fields via view)
CREATE POLICY "Client admins can view org users"
ON public.utilisateurs_client
FOR SELECT
USING (
    client_id = get_user_client_id() 
    AND is_client_admin()
);

-- 3. Global admins can view all users
CREATE POLICY "Global admins can view all users"
ON public.utilisateurs_client
FOR SELECT
USING (has_role(auth.uid(), 'admin'::app_role));