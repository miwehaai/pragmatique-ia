-- Table pour les charges de la société
CREATE TABLE public.charges_societe (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  libelle TEXT NOT NULL,
  description TEXT,
  type_charge TEXT NOT NULL CHECK (type_charge IN ('recurrente', 'variable')),
  categorie TEXT NOT NULL,
  montant NUMERIC(10,2) NOT NULL,
  frequence TEXT CHECK (frequence IN ('mensuel', 'trimestriel', 'annuel', 'ponctuel')),
  date_debut DATE,
  date_fin DATE,
  date_echeance DATE,
  fournisseur TEXT,
  reference_contrat TEXT,
  actif BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.charges_societe ENABLE ROW LEVEL SECURITY;

-- Only admins can manage charges
CREATE POLICY "Admins can view charges"
  ON public.charges_societe
  FOR SELECT
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can insert charges"
  ON public.charges_societe
  FOR INSERT
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can update charges"
  ON public.charges_societe
  FOR UPDATE
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins can delete charges"
  ON public.charges_societe
  FOR DELETE
  USING (public.has_role(auth.uid(), 'admin'));

-- Trigger for updated_at
CREATE TRIGGER update_charges_societe_updated_at
  BEFORE UPDATE ON public.charges_societe
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();