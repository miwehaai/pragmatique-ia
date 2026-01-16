-- Create a table to queue email notifications
CREATE TABLE IF NOT EXISTS public.email_notification_queue (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  type TEXT NOT NULL,
  recipient_email TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  details JSONB,
  processed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.email_notification_queue ENABLE ROW LEVEL SECURITY;

-- Allow admin to read
CREATE POLICY "Admins can manage email queue"
  ON public.email_notification_queue
  FOR ALL
  USING (true);

-- Create trigger to queue email when document is validated
CREATE OR REPLACE FUNCTION public.queue_document_validation_email()
RETURNS TRIGGER AS $$
DECLARE
  client_email TEXT;
  client_name TEXT;
  doc_type_name TEXT;
BEGIN
  -- Only trigger on actual validation change
  IF OLD.valide_admin = NEW.valide_admin AND OLD.commentaire_admin IS NOT DISTINCT FROM NEW.commentaire_admin THEN
    RETURN NEW;
  END IF;

  -- Get client info
  SELECT c.email_contact, c.nom_entreprise INTO client_email, client_name
  FROM public.clients c
  WHERE c.id = NEW.client_id;

  -- Get document type name
  IF NEW.type_document_id IS NOT NULL THEN
    SELECT titre INTO doc_type_name
    FROM public.types_document_client
    WHERE id = NEW.type_document_id;
  END IF;

  -- Queue email notification
  IF client_email IS NOT NULL THEN
    INSERT INTO public.email_notification_queue (
      type,
      recipient_email,
      recipient_name,
      details
    ) VALUES (
      CASE WHEN NEW.valide_admin THEN 'document_validated' ELSE 'document_rejected' END,
      client_email,
      COALESCE(client_name, 'Cher client'),
      jsonb_build_object(
        'document_name', COALESCE(doc_type_name, 'Document'),
        'comment', NEW.commentaire_admin
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for queuing email on document validation
DROP TRIGGER IF EXISTS queue_email_on_document_validation ON public.documents_client;
CREATE TRIGGER queue_email_on_document_validation
  AFTER UPDATE OF valide_admin, commentaire_admin ON public.documents_client
  FOR EACH ROW
  EXECUTE FUNCTION public.queue_document_validation_email();

-- Create trigger to queue email when payment request status changes
CREATE OR REPLACE FUNCTION public.queue_payment_status_email()
RETURNS TRIGGER AS $$
DECLARE
  partner_email TEXT;
  partner_name TEXT;
  email_type TEXT;
BEGIN
  -- Only trigger on status change
  IF OLD.statut = NEW.statut THEN
    RETURN NEW;
  END IF;

  -- Get partner info
  SELECT p.email, p.nom_complet INTO partner_email, partner_name
  FROM public.partenaires p
  WHERE p.id = NEW.partenaire_id;

  -- Determine email type
  CASE NEW.statut
    WHEN 'approuve' THEN
      email_type := 'payment_approved';
    WHEN 'refuse' THEN
      email_type := 'payment_rejected';
    WHEN 'paye' THEN
      email_type := 'payment_completed';
    ELSE
      RETURN NEW;
  END CASE;

  -- Queue email notification
  IF partner_email IS NOT NULL AND email_type IS NOT NULL THEN
    INSERT INTO public.email_notification_queue (
      type,
      recipient_email,
      recipient_name,
      details
    ) VALUES (
      email_type,
      partner_email,
      COALESCE(partner_name, 'Cher partenaire'),
      jsonb_build_object(
        'amount', NEW.montant,
        'comment', NEW.notes_admin
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for queuing email on payment status change
DROP TRIGGER IF EXISTS queue_email_on_payment_status ON public.demandes_paiement_partenaire;
CREATE TRIGGER queue_email_on_payment_status
  AFTER UPDATE OF statut ON public.demandes_paiement_partenaire
  FOR EACH ROW
  EXECUTE FUNCTION public.queue_payment_status_email();

-- Create trigger to queue email when signature status changes
CREATE OR REPLACE FUNCTION public.queue_signature_status_email()
RETURNS TRIGGER AS $$
DECLARE
  client_email TEXT;
  client_name TEXT;
  doc_title TEXT;
  email_type TEXT;
BEGIN
  -- Only trigger on status change
  IF OLD.statut = NEW.statut THEN
    RETURN NEW;
  END IF;

  -- Get client info
  SELECT c.email_contact, c.nom_entreprise INTO client_email, client_name
  FROM public.clients c
  WHERE c.id = NEW.client_id;

  -- Get document title
  SELECT titre_affiche INTO doc_title
  FROM public.documents
  WHERE id = NEW.document_id;

  -- Determine email type
  CASE NEW.statut
    WHEN 'signe' THEN
      email_type := 'signature_completed';
    WHEN 'refuse' THEN
      email_type := 'signature_refused';
    ELSE
      RETURN NEW;
  END CASE;

  -- Queue email notification
  IF client_email IS NOT NULL AND email_type IS NOT NULL THEN
    INSERT INTO public.email_notification_queue (
      type,
      recipient_email,
      recipient_name,
      details
    ) VALUES (
      email_type,
      client_email,
      COALESCE(client_name, 'Cher client'),
      jsonb_build_object(
        'document_name', COALESCE(doc_title, 'Document'),
        'comment', NEW.commentaire_refus
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for queuing email on signature status change
DROP TRIGGER IF EXISTS queue_email_on_signature_status ON public.demandes_signature;
CREATE TRIGGER queue_email_on_signature_status
  AFTER UPDATE OF statut ON public.demandes_signature
  FOR EACH ROW
  EXECUTE FUNCTION public.queue_signature_status_email();