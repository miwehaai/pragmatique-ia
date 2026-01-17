-- Create fournisseurs table
CREATE TABLE public.fournisseurs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nom TEXT NOT NULL,
  type TEXT DEFAULT 'prestataire',
  email TEXT,
  telephone TEXT,
  adresse TEXT,
  siret TEXT,
  notes TEXT,
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.fournisseurs ENABLE ROW LEVEL SECURITY;

-- Create policies for admin access
CREATE POLICY "Admins can view all fournisseurs" 
ON public.fournisseurs 
FOR SELECT 
TO authenticated
USING (true);

CREATE POLICY "Admins can create fournisseurs" 
ON public.fournisseurs 
FOR INSERT 
TO authenticated
WITH CHECK (true);

CREATE POLICY "Admins can update fournisseurs" 
ON public.fournisseurs 
FOR UPDATE 
TO authenticated
USING (true);

CREATE POLICY "Admins can delete fournisseurs" 
ON public.fournisseurs 
FOR DELETE 
TO authenticated
USING (true);

-- Add trigger for updated_at
CREATE TRIGGER update_fournisseurs_updated_at
BEFORE UPDATE ON public.fournisseurs
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Add foreign key to charges_societe
ALTER TABLE public.charges_societe 
ADD COLUMN fournisseur_id UUID REFERENCES public.fournisseurs(id);

-- Insert existing fournisseurs from charges_societe
INSERT INTO public.fournisseurs (nom, type)
SELECT DISTINCT fournisseur, 
  CASE 
    WHEN type_charge = 'recurrente' THEN 'abonnement'
    ELSE 'prestataire'
  END
FROM public.charges_societe 
WHERE fournisseur IS NOT NULL AND fournisseur != ''
ON CONFLICT DO NOTHING;