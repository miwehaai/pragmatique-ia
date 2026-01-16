-- Fix security issues: Drop the SECURITY DEFINER view and recreate as regular view
DROP VIEW IF EXISTS public.clients_vue_partenaires;

-- Recreate view without SECURITY DEFINER (regular view respects caller's RLS)
CREATE VIEW public.clients_vue_partenaires AS
SELECT 
    c.id,
    c.nom_entreprise,
    c.secteur_activite,
    c.created_at,
    c.apporteur_id
FROM public.clients c
WHERE c.apporteur_id IS NOT NULL;