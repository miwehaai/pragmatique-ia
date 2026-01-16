-- Table pour les informations légales de l'entreprise
CREATE TABLE public.company_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  -- Identité de l'entreprise
  raison_sociale TEXT NOT NULL DEFAULT 'IA Partners',
  forme_juridique TEXT DEFAULT 'SAS',
  siret TEXT,
  siren TEXT,
  numero_tva TEXT,
  rcs_ville TEXT,
  capital_social NUMERIC,
  code_ape TEXT,
  -- Coordonnées
  adresse TEXT,
  code_postal TEXT,
  ville TEXT,
  pays TEXT DEFAULT 'France',
  telephone TEXT,
  email TEXT,
  site_web TEXT,
  -- Conditions de paiement par défaut
  delai_paiement_jours INTEGER DEFAULT 30,
  taux_penalites_retard NUMERIC DEFAULT 12.00,
  escompte_paiement_anticipe BOOLEAN DEFAULT false,
  taux_escompte NUMERIC DEFAULT 0,
  -- Mentions légales personnalisées
  mention_penalites TEXT DEFAULT 'En cas de retard de paiement, des pénalités de retard seront appliquées au taux annuel de {taux_penalites}%. Une indemnité forfaitaire de 40€ pour frais de recouvrement sera également due (art. L441-10 du Code de commerce).',
  mention_escompte TEXT DEFAULT 'Pas d''escompte pour paiement anticipé.',
  mention_mediateur TEXT,
  -- Métadonnées
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Une seule ligne de configuration
ALTER TABLE public.company_settings ADD CONSTRAINT company_settings_singleton CHECK (id IS NOT NULL);

-- Insérer les valeurs par défaut
INSERT INTO public.company_settings (
  raison_sociale,
  forme_juridique,
  email
) VALUES (
  'IA Partners',
  'SAS',
  'contact@ia-partners.fr'
);

-- Trigger pour updated_at
CREATE TRIGGER update_company_settings_updated_at
  BEFORE UPDATE ON public.company_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- RLS pour company_settings (lecture publique, écriture admin uniquement)
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Lecture publique des paramètres entreprise"
  ON public.company_settings
  FOR SELECT
  USING (true);

CREATE POLICY "Modification par admin uniquement"
  ON public.company_settings
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));