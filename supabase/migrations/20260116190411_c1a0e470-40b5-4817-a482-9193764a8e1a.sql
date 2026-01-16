-- Create trigger function to notify admin when a client uploads a document
CREATE OR REPLACE FUNCTION public.notify_admin_document_client_uploaded()
RETURNS TRIGGER AS $$
DECLARE
  client_name TEXT;
  doc_type_name TEXT;
BEGIN
  -- Get client name
  SELECT nom_entreprise INTO client_name
  FROM public.clients
  WHERE id = NEW.client_id;

  -- Get document type name if available
  IF NEW.type_document_id IS NOT NULL THEN
    SELECT titre INTO doc_type_name
    FROM public.types_document_client
    WHERE id = NEW.type_document_id;
  END IF;

  -- Insert notification for admin
  INSERT INTO public.notifications_admin (
    type,
    titre,
    message,
    lien,
    lu,
    metadata
  ) VALUES (
    'document_client',
    'Nouveau document client',
    COALESCE(client_name, 'Client inconnu') || ' a uploadé ' || COALESCE(doc_type_name, 'un document'),
    '/admin/documents-clients',
    false,
    jsonb_build_object(
      'document_id', NEW.id,
      'client_id', NEW.client_id,
      'client_name', client_name,
      'document_type', doc_type_name
    )
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger on documents_client table
DROP TRIGGER IF EXISTS on_document_client_uploaded ON public.documents_client;
CREATE TRIGGER on_document_client_uploaded
  AFTER INSERT ON public.documents_client
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_admin_document_client_uploaded();