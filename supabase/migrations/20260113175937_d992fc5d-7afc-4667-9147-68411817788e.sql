-- Drop the incorrect policy and recreate with correct condition
DROP POLICY IF EXISTS "Anyone can view documents linked to signature requests" ON public.documents;

CREATE POLICY "Anyone can view documents linked to signature requests" 
ON public.documents 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.demandes_signature ds 
    WHERE ds.document_id = documents.id 
    AND ds.statut = 'en_attente'
    AND ds.date_expiration > now()
  )
);