-- Table pour les demandes de paiement des partenaires
CREATE TABLE public.demandes_paiement_partenaire (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  partenaire_id UUID NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
  client_id UUID REFERENCES public.clients(id) ON DELETE SET NULL,
  projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
  commission_id UUID REFERENCES public.commissions(id) ON DELETE SET NULL,
  montant NUMERIC NOT NULL,
  description TEXT,
  statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'approuvee', 'rejetee', 'payee')),
  facture_partenaire_id UUID,
  date_demande TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  date_traitement TIMESTAMP WITH TIME ZONE,
  notes_admin TEXT,
  traite_par TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table pour les factures uploadées par les partenaires
CREATE TABLE public.factures_partenaires (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  partenaire_id UUID NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
  demande_paiement_id UUID REFERENCES public.demandes_paiement_partenaire(id) ON DELETE SET NULL,
  numero_facture TEXT NOT NULL,
  montant_ht NUMERIC NOT NULL,
  montant_ttc NUMERIC NOT NULL,
  taux_tva NUMERIC DEFAULT 20,
  date_facture DATE NOT NULL,
  fichier TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente', 'validee', 'rejetee')),
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add foreign key for facture on demande_paiement
ALTER TABLE public.demandes_paiement_partenaire 
ADD CONSTRAINT demandes_paiement_partenaire_facture_id_fkey 
FOREIGN KEY (facture_partenaire_id) REFERENCES public.factures_partenaires(id) ON DELETE SET NULL;

-- Table pour les notifications admin
CREATE TABLE public.notifications_admin (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  type TEXT NOT NULL,
  titre TEXT NOT NULL,
  message TEXT,
  lien TEXT,
  lu BOOLEAN NOT NULL DEFAULT false,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.demandes_paiement_partenaire ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.factures_partenaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications_admin ENABLE ROW LEVEL SECURITY;

-- Policies for demandes_paiement_partenaire
CREATE POLICY "Partners can view their own payment requests"
ON public.demandes_paiement_partenaire
FOR SELECT
USING (partenaire_id = public.get_partner_id());

CREATE POLICY "Partners can create their own payment requests"
ON public.demandes_paiement_partenaire
FOR INSERT
WITH CHECK (partenaire_id = public.get_partner_id());

CREATE POLICY "Partners can update their pending payment requests"
ON public.demandes_paiement_partenaire
FOR UPDATE
USING (partenaire_id = public.get_partner_id() AND statut = 'en_attente');

CREATE POLICY "Admins can manage all payment requests"
ON public.demandes_paiement_partenaire
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Policies for factures_partenaires
CREATE POLICY "Partners can view their own invoices"
ON public.factures_partenaires
FOR SELECT
USING (partenaire_id = public.get_partner_id());

CREATE POLICY "Partners can create their own invoices"
ON public.factures_partenaires
FOR INSERT
WITH CHECK (partenaire_id = public.get_partner_id());

CREATE POLICY "Partners can update their pending invoices"
ON public.factures_partenaires
FOR UPDATE
USING (partenaire_id = public.get_partner_id() AND statut = 'en_attente');

CREATE POLICY "Admins can manage all partner invoices"
ON public.factures_partenaires
FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

-- Policies for notifications_admin
CREATE POLICY "Admins can view all admin notifications"
ON public.notifications_admin
FOR SELECT
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update admin notifications"
ON public.notifications_admin
FOR UPDATE
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "System can create admin notifications"
ON public.notifications_admin
FOR INSERT
WITH CHECK (true);

-- Create storage bucket for partner invoices
INSERT INTO storage.buckets (id, name, public) 
VALUES ('factures-partenaires', 'factures-partenaires', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for partner invoices
CREATE POLICY "Partners can upload their invoices"
ON storage.objects
FOR INSERT
WITH CHECK (bucket_id = 'factures-partenaires' AND auth.uid() IS NOT NULL);

CREATE POLICY "Partners can view their invoices"
ON storage.objects
FOR SELECT
USING (bucket_id = 'factures-partenaires' AND auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage partner invoices"
ON storage.objects
FOR ALL
USING (bucket_id = 'factures-partenaires' AND public.has_role(auth.uid(), 'admin'));

-- Trigger to create admin notification when payment request is created
CREATE OR REPLACE FUNCTION public.notify_admin_on_payment_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_partner_name TEXT;
BEGIN
  SELECT nom_complet INTO v_partner_name FROM partenaires WHERE id = NEW.partenaire_id;
  
  INSERT INTO notifications_admin (type, titre, message, lien, metadata)
  VALUES (
    'demande_paiement',
    'Nouvelle demande de paiement',
    v_partner_name || ' a soumis une demande de paiement de ' || NEW.montant || ' €',
    '/admin/partenaires',
    jsonb_build_object('demande_id', NEW.id, 'partenaire_id', NEW.partenaire_id, 'montant', NEW.montant)
  );
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_payment_request_created
AFTER INSERT ON public.demandes_paiement_partenaire
FOR EACH ROW
EXECUTE FUNCTION public.notify_admin_on_payment_request();

-- Trigger to check for missing invoice and notify
CREATE OR REPLACE FUNCTION public.check_payment_missing_invoice()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_partner_name TEXT;
BEGIN
  -- When payment request is approved but no invoice attached
  IF NEW.statut = 'approuvee' AND NEW.facture_partenaire_id IS NULL THEN
    SELECT nom_complet INTO v_partner_name FROM partenaires WHERE id = NEW.partenaire_id;
    
    INSERT INTO notifications_admin (type, titre, message, lien, metadata)
    VALUES (
      'facture_manquante',
      'Facture manquante',
      'La demande de paiement de ' || v_partner_name || ' (' || NEW.montant || ' €) n''a pas de facture associée',
      '/admin/partenaires',
      jsonb_build_object('demande_id', NEW.id, 'partenaire_id', NEW.partenaire_id)
    );
  END IF;
  
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_payment_status_change
AFTER UPDATE OF statut ON public.demandes_paiement_partenaire
FOR EACH ROW
EXECUTE FUNCTION public.check_payment_missing_invoice();

-- Triggers for updated_at
CREATE TRIGGER update_demandes_paiement_updated_at
BEFORE UPDATE ON public.demandes_paiement_partenaire
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_factures_partenaires_updated_at
BEFORE UPDATE ON public.factures_partenaires
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();