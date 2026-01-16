-- Create trigger function to notify client when a document is validated/rejected
CREATE OR REPLACE FUNCTION public.notify_client_document_validated()
RETURNS TRIGGER AS $$
DECLARE
  doc_type_name TEXT;
  status_text TEXT;
  message_text TEXT;
BEGIN
  -- Only trigger on actual status change
  IF OLD.valide_admin = NEW.valide_admin AND OLD.commentaire_admin IS NOT DISTINCT FROM NEW.commentaire_admin THEN
    RETURN NEW;
  END IF;

  -- Get document type name
  IF NEW.type_document_id IS NOT NULL THEN
    SELECT titre INTO doc_type_name
    FROM public.types_document_client
    WHERE id = NEW.type_document_id;
  END IF;

  -- Determine status
  IF NEW.valide_admin THEN
    status_text := 'validé';
    message_text := 'Votre document "' || COALESCE(doc_type_name, 'Document') || '" a été validé par notre équipe.';
  ELSE
    status_text := 'rejeté';
    message_text := 'Votre document "' || COALESCE(doc_type_name, 'Document') || '" nécessite des modifications.';
    IF NEW.commentaire_admin IS NOT NULL THEN
      message_text := message_text || ' Commentaire: ' || NEW.commentaire_admin;
    END IF;
  END IF;

  -- Insert notification for client
  INSERT INTO public.notifications_client (
    client_id,
    type,
    titre,
    message,
    lien,
    lu
  ) VALUES (
    NEW.client_id,
    'document',
    'Document ' || status_text,
    message_text,
    '/client/documents',
    false
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger
DROP TRIGGER IF EXISTS on_document_client_validated ON public.documents_client;
CREATE TRIGGER on_document_client_validated
  AFTER UPDATE OF valide_admin, commentaire_admin ON public.documents_client
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_client_document_validated();

-- Create trigger function to notify client when a signature request is processed
CREATE OR REPLACE FUNCTION public.notify_client_signature_status()
RETURNS TRIGGER AS $$
DECLARE
  doc_title TEXT;
  status_text TEXT;
  message_text TEXT;
BEGIN
  -- Only trigger on status change
  IF OLD.statut = NEW.statut THEN
    RETURN NEW;
  END IF;

  -- Get document title
  SELECT titre_affiche INTO doc_title
  FROM public.documents
  WHERE id = NEW.document_id;

  -- Determine notification based on new status
  CASE NEW.statut
    WHEN 'signe' THEN
      status_text := 'Document signé';
      message_text := 'Le document "' || COALESCE(doc_title, 'Document') || '" a été signé avec succès.';
    WHEN 'refuse' THEN
      status_text := 'Signature refusée';
      message_text := 'La signature du document "' || COALESCE(doc_title, 'Document') || '" a été refusée.';
      IF NEW.commentaire_refus IS NOT NULL THEN
        message_text := message_text || ' Motif: ' || NEW.commentaire_refus;
      END IF;
    WHEN 'expire' THEN
      status_text := 'Demande expirée';
      message_text := 'La demande de signature pour "' || COALESCE(doc_title, 'Document') || '" a expiré.';
    ELSE
      RETURN NEW;
  END CASE;

  -- Insert notification for client
  INSERT INTO public.notifications_client (
    client_id,
    type,
    titre,
    message,
    lien,
    lu
  ) VALUES (
    NEW.client_id,
    'document',
    status_text,
    message_text,
    '/client/documents',
    false
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for signature status
DROP TRIGGER IF EXISTS on_signature_status_change ON public.demandes_signature;
CREATE TRIGGER on_signature_status_change
  AFTER UPDATE OF statut ON public.demandes_signature
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_client_signature_status();

-- Create trigger function to notify partner when payment request is processed
CREATE OR REPLACE FUNCTION public.notify_partner_payment_status()
RETURNS TRIGGER AS $$
DECLARE
  status_text TEXT;
  message_text TEXT;
BEGIN
  -- Only trigger on status change
  IF OLD.statut = NEW.statut THEN
    RETURN NEW;
  END IF;

  -- Determine notification based on new status
  CASE NEW.statut
    WHEN 'approuve' THEN
      status_text := 'Demande approuvée';
      message_text := 'Votre demande de paiement de ' || NEW.montant || '€ a été approuvée.';
    WHEN 'refuse' THEN
      status_text := 'Demande refusée';
      message_text := 'Votre demande de paiement de ' || NEW.montant || '€ a été refusée.';
      IF NEW.notes_admin IS NOT NULL THEN
        message_text := message_text || ' Motif: ' || NEW.notes_admin;
      END IF;
    WHEN 'paye' THEN
      status_text := 'Paiement effectué';
      message_text := 'Votre paiement de ' || NEW.montant || '€ a été effectué.';
    WHEN 'en_attente_facture' THEN
      status_text := 'Facture requise';
      message_text := 'Veuillez transmettre votre facture pour la demande de ' || NEW.montant || '€.';
    ELSE
      RETURN NEW;
  END CASE;

  -- Insert notification for partner
  INSERT INTO public.notifications_partenaire (
    partenaire_id,
    type,
    titre,
    message,
    lien,
    lu
  ) VALUES (
    NEW.partenaire_id,
    'paiement',
    status_text,
    message_text,
    '/partenaire/demandes-paiement',
    false
  );

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create notifications_partenaire table if not exists
CREATE TABLE IF NOT EXISTS public.notifications_partenaire (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  partenaire_id UUID NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  titre TEXT NOT NULL,
  message TEXT,
  lien TEXT,
  lu BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.notifications_partenaire ENABLE ROW LEVEL SECURITY;

-- Create RLS policies for partners
CREATE POLICY "Partners can view their own notifications"
  ON public.notifications_partenaire
  FOR SELECT
  USING (partenaire_id IN (
    SELECT id FROM public.partenaires WHERE user_id = auth.uid()
  ));

CREATE POLICY "Partners can update their own notifications"
  ON public.notifications_partenaire
  FOR UPDATE
  USING (partenaire_id IN (
    SELECT id FROM public.partenaires WHERE user_id = auth.uid()
  ));

-- Enable realtime for partner notifications
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications_partenaire;

-- Create trigger for partner payment status
DROP TRIGGER IF EXISTS on_payment_request_status_change ON public.demandes_paiement_partenaire;
CREATE TRIGGER on_payment_request_status_change
  AFTER UPDATE OF statut ON public.demandes_paiement_partenaire
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_partner_payment_status();