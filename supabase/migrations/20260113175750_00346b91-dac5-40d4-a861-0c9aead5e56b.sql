-- Policy to allow anyone to view documents that are linked to a signature request
-- This is needed for external signers to see document info on the signature page
CREATE POLICY "Anyone can view documents linked to signature requests" 
ON public.documents 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.demandes_signature ds 
    WHERE ds.document_id = id 
    AND ds.statut = 'en_attente'
    AND ds.date_expiration > now()
  )
);