-- Trigger to automatically update document status when signature is completed
CREATE OR REPLACE FUNCTION public.update_document_status_on_signature()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- When signature request status changes to 'signe'
  IF NEW.statut = 'signe' AND (OLD.statut IS NULL OR OLD.statut != 'signe') THEN
    UPDATE public.documents
    SET statut = 'signe', updated_at = now()
    WHERE id = NEW.document_id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger on demandes_signature table
DROP TRIGGER IF EXISTS trigger_update_document_status_on_signature ON public.demandes_signature;
CREATE TRIGGER trigger_update_document_status_on_signature
  AFTER UPDATE ON public.demandes_signature
  FOR EACH ROW
  EXECUTE FUNCTION public.update_document_status_on_signature();

-- Also trigger on insert in case signature is created as already signed
DROP TRIGGER IF EXISTS trigger_update_document_status_on_signature_insert ON public.demandes_signature;
CREATE TRIGGER trigger_update_document_status_on_signature_insert
  AFTER INSERT ON public.demandes_signature
  FOR EACH ROW
  WHEN (NEW.statut = 'signe')
  EXECUTE FUNCTION public.update_document_status_on_signature();