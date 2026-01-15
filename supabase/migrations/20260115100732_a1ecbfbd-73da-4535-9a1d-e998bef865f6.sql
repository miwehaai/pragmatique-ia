-- Fix the function with correct token type (text, not uuid)
CREATE OR REPLACE FUNCTION public.get_signature_request_by_token(p_token text)
RETURNS TABLE (
  id uuid,
  document_id uuid,
  signataire_nom text,
  signataire_email text,
  statut text,
  date_demande timestamptz,
  date_expiration timestamptz,
  date_signature timestamptz,
  commentaire_refus text,
  sms_verified boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    ds.id,
    ds.document_id,
    ds.signataire_nom,
    ds.signataire_email,
    ds.statut,
    ds.date_demande,
    ds.date_expiration,
    ds.date_signature,
    ds.commentaire_refus,
    ds.sms_verified
  FROM public.demandes_signature ds
  WHERE ds.token = p_token
  LIMIT 1;
$$;

-- Drop the problematic UUID version if it exists
DROP FUNCTION IF EXISTS public.get_signature_request_by_token(uuid);

-- Create a restrictive SELECT policy for demandes_signature
-- Authenticated clients and admins only - anonymous users must use RPC
CREATE POLICY "Authenticated users or clients can view demandes_signature" 
ON public.demandes_signature 
FOR SELECT 
USING (
  -- Admins can see all
  has_role(auth.uid(), 'admin'::app_role) 
  OR 
  -- Clients can see their own
  client_id = get_user_client_id()
);