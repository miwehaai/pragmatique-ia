-- 1. Renforcer la politique RLS pour utilisateurs_client : seul l'utilisateur peut voir son propre profil
-- (les admin_client peuvent voir les autres utilisateurs de leur organisation)
DROP POLICY IF EXISTS "Users can view their own profile" ON public.utilisateurs_client;

CREATE POLICY "Users can view own profile or admins can view org users" 
ON public.utilisateurs_client 
FOR SELECT 
USING (
  user_id = auth.uid() 
  OR (
    client_id = get_user_client_id() 
    AND is_client_admin()
  )
);

-- 2. Créer une vue sécurisée pour les clés API qui masque les clés
CREATE OR REPLACE VIEW public.cles_api_masked AS
SELECT 
  id,
  client_id,
  projet_id,
  CASE 
    WHEN LENGTH(cle) > 8 THEN 
      LEFT(cle, 4) || REPEAT('•', GREATEST(LENGTH(cle) - 8, 8)) || RIGHT(cle, 4)
    ELSE 
      REPEAT('•', 8)
  END as cle_masquee,
  -- Ne jamais exposer la clé complète via la vue
  date_generation,
  date_expiration,
  active,
  commentaire,
  created_at
FROM public.cles_api;

-- 3. Créer une politique RLS pour la vue
ALTER VIEW public.cles_api_masked OWNER TO postgres;

-- 4. Créer une fonction sécurisée pour vérifier une clé API (sans l'exposer)
CREATE OR REPLACE FUNCTION public.verify_api_key(api_key text)
RETURNS TABLE(client_id uuid, projet_id uuid, active boolean, expired boolean)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    c.client_id,
    c.projet_id,
    c.active,
    (c.date_expiration < NOW()) as expired
  FROM public.cles_api c
  WHERE c.cle = api_key
  LIMIT 1;
END;
$$;

-- 5. Restreindre l'accès direct à la table cles_api - seuls les admins peuvent voir les clés complètes
DROP POLICY IF EXISTS "Clients can view their api keys" ON public.cles_api;

CREATE POLICY "Only admins can view full api keys" 
ON public.cles_api 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::app_role));

-- 6. Politique pour que les clients voient leurs clés masquées via la vue
-- Note: La vue sera accessible via une fonction RPC sécurisée

-- 7. Créer une fonction RPC pour récupérer les clés masquées du client
CREATE OR REPLACE FUNCTION public.get_client_api_keys()
RETURNS TABLE(
  id uuid,
  client_id uuid,
  projet_id uuid,
  cle_masquee text,
  date_generation timestamptz,
  date_expiration timestamptz,
  active boolean,
  commentaire text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_client_id uuid;
BEGIN
  -- Récupérer le client_id de l'utilisateur actuel
  v_client_id := get_user_client_id();
  
  -- Vérifier que l'utilisateur a les droits (admin_client ou referent_ia)
  IF v_client_id IS NULL OR NOT (is_client_admin() OR is_referent_ia()) THEN
    RETURN;
  END IF;
  
  RETURN QUERY
  SELECT 
    c.id,
    c.client_id,
    c.projet_id,
    CASE 
      WHEN LENGTH(c.cle) > 8 THEN 
        LEFT(c.cle, 4) || REPEAT('•', GREATEST(LENGTH(c.cle) - 8, 8)) || RIGHT(c.cle, 4)
      ELSE 
        REPEAT('•', 8)
    END as cle_masquee,
    c.date_generation,
    c.date_expiration,
    c.active,
    c.commentaire
  FROM public.cles_api c
  WHERE c.client_id = v_client_id
  ORDER BY c.date_generation DESC;
END;
$$;