-- Table des aides et subventions disponibles
CREATE TABLE public.aides_subventions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nom TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  description TEXT,
  organisme TEXT NOT NULL, -- OPCO, BPI, France Num, etc.
  type_beneficiaire TEXT NOT NULL DEFAULT 'client' CHECK (type_beneficiaire IN ('client', 'prestataire', 'les_deux')),
  montant_fixe NUMERIC,
  pourcentage_max NUMERIC,
  plafond NUMERIC,
  conditions_eligibilite TEXT,
  documents_requis TEXT[],
  url_info TEXT,
  actif BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table des aides appliquées sur les documents (devis/factures)
CREATE TABLE public.aides_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  document_id UUID NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  aide_id UUID NOT NULL REFERENCES public.aides_subventions(id) ON DELETE RESTRICT,
  montant NUMERIC NOT NULL,
  versee_a TEXT NOT NULL CHECK (versee_a IN ('client', 'prestataire')),
  statut TEXT NOT NULL DEFAULT 'prevue' CHECK (statut IN ('prevue', 'demande_en_cours', 'accordee', 'versee', 'refusee')),
  date_demande DATE,
  date_accord DATE,
  date_versement DATE,
  numero_dossier TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table de suivi des demandes d'aides
CREATE TABLE public.suivi_demandes_aides (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  aide_document_id UUID NOT NULL REFERENCES public.aides_documents(id) ON DELETE CASCADE,
  date_action TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  action TEXT NOT NULL,
  effectue_par TEXT NOT NULL CHECK (effectue_par IN ('nous', 'client')),
  description TEXT,
  document_joint TEXT,
  prochaine_action TEXT,
  date_prochaine_action DATE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.aides_subventions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.aides_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suivi_demandes_aides ENABLE ROW LEVEL SECURITY;

-- Policies for aides_subventions
CREATE POLICY "Admins can manage aides_subventions"
ON public.aides_subventions FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view active aides"
ON public.aides_subventions FOR SELECT
USING (auth.uid() IS NOT NULL AND actif = true);

-- Policies for aides_documents
CREATE POLICY "Admins can manage aides_documents"
ON public.aides_documents FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their aides_documents"
ON public.aides_documents FOR SELECT
USING (document_id IN (
  SELECT id FROM public.documents WHERE client_id = public.get_user_client_id()
));

-- Policies for suivi_demandes_aides
CREATE POLICY "Admins can manage suivi_demandes_aides"
ON public.suivi_demandes_aides FOR ALL
USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their suivi_demandes"
ON public.suivi_demandes_aides FOR SELECT
USING (aide_document_id IN (
  SELECT ad.id FROM public.aides_documents ad
  JOIN public.documents d ON ad.document_id = d.id
  WHERE d.client_id = public.get_user_client_id()
));

-- Triggers for updated_at
CREATE TRIGGER update_aides_subventions_updated_at
BEFORE UPDATE ON public.aides_subventions
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_aides_documents_updated_at
BEFORE UPDATE ON public.aides_documents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Insert some common subsidies
INSERT INTO public.aides_subventions (nom, code, description, organisme, type_beneficiaire, montant_fixe, pourcentage_max, plafond, conditions_eligibilite) VALUES
('France Num - Diagnostic IA', 'FRANCE_NUM_DIAG', 'Aide au diagnostic de maturité numérique et IA', 'France Num', 'client', NULL, 50, 8800, 'TPE/PME de moins de 250 salariés'),
('OPCO - Formation IA', 'OPCO_FORMATION', 'Prise en charge des formations IA par l''OPCO', 'OPCO', 'prestataire', NULL, 100, NULL, 'Entreprise à jour de ses cotisations OPCO'),
('BPI France - Diagnostic Data IA', 'BPI_DATA_IA', 'Diagnostic data et intelligence artificielle', 'BPI France', 'client', NULL, 50, 10000, 'PME de 10 à 250 salariés'),
('Crédit d''impôt Innovation', 'CII', 'Crédit d''impôt pour les dépenses d''innovation', 'État', 'client', NULL, 20, 400000, 'PME au sens communautaire');