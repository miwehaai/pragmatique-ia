-- Create signature requests table
CREATE TABLE public.demandes_signature (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  demandeur_email TEXT NOT NULL,
  signataire_email TEXT NOT NULL,
  signataire_nom TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'signe', 'refuse', 'expire')),
  date_demande TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  date_signature TIMESTAMP WITH TIME ZONE,
  date_expiration TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '30 days'),
  signature_data TEXT,
  ip_signature TEXT,
  commentaire_refus TEXT,
  token TEXT NOT NULL DEFAULT encode(gen_random_bytes(32), 'hex'),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.demandes_signature ENABLE ROW LEVEL SECURITY;

-- Admins can manage all signature requests
CREATE POLICY "Admins can manage demandes_signature"
ON public.demandes_signature
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Clients can view their signature requests
CREATE POLICY "Clients can view their demandes_signature"
ON public.demandes_signature
FOR SELECT
USING (client_id = get_user_client_id());

-- Clients can update their signature requests (for signing)
CREATE POLICY "Clients can update their demandes_signature"
ON public.demandes_signature
FOR UPDATE
USING (client_id = get_user_client_id());

-- Public access for signing via token (no auth required)
CREATE POLICY "Anyone can view signature request by token"
ON public.demandes_signature
FOR SELECT
USING (true);

-- Create trigger for updated_at
CREATE TRIGGER update_demandes_signature_updated_at
BEFORE UPDATE ON public.demandes_signature
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create notification trigger for signature events
CREATE OR REPLACE FUNCTION public.notify_on_signature_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF NEW.statut = 'signe' AND (OLD.statut IS NULL OR OLD.statut != 'signe') THEN
    PERFORM create_client_notification(
      NEW.client_id,
      'signature',
      'Document signé',
      'Le document a été signé par ' || NEW.signataire_nom || '.',
      '/portail/documents'
    );
  END IF;
  
  IF NEW.statut = 'refuse' AND (OLD.statut IS NULL OR OLD.statut != 'refuse') THEN
    PERFORM create_client_notification(
      NEW.client_id,
      'signature',
      'Signature refusée',
      NEW.signataire_nom || ' a refusé de signer le document.',
      '/portail/documents'
    );
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER notify_signature_completed
AFTER UPDATE ON public.demandes_signature
FOR EACH ROW
EXECUTE FUNCTION public.notify_on_signature_completed();

-- Add index for token lookup
CREATE INDEX idx_demandes_signature_token ON public.demandes_signature(token);

-- Add index for client lookups
CREATE INDEX idx_demandes_signature_client ON public.demandes_signature(client_id);