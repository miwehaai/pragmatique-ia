-- Drop the existing function first
DROP FUNCTION IF EXISTS public.get_signature_request_by_token(text);

-- Recreate with extended return type
CREATE OR REPLACE FUNCTION public.get_signature_request_by_token(p_token text)
RETURNS TABLE (
  id uuid,
  document_id uuid,
  signataire_nom text,
  signataire_email text,
  demandeur_email text,
  statut text,
  date_demande timestamptz,
  date_expiration timestamptz,
  date_signature timestamptz,
  commentaire_refus text,
  document_hash text,
  sms_verified boolean,
  signataire_telephone text,
  document_titre text,
  document_fichier text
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
    ds.demandeur_email,
    ds.statut,
    ds.date_demande,
    ds.date_expiration,
    ds.date_signature,
    ds.commentaire_refus,
    ds.document_hash,
    ds.sms_verified,
    ds.signataire_telephone,
    d.titre_affiche as document_titre,
    d.fichier_joint as document_fichier
  FROM public.demandes_signature ds
  LEFT JOIN public.documents d ON d.id = ds.document_id
  WHERE ds.token = p_token
  LIMIT 1;
$$;