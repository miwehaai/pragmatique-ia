-- =====================================================
-- MIGRATION: Système de devis/factures avec acomptes et numérotation automatique
-- =====================================================

-- 1. Ajouter le nouveau type de document deposit_invoice
ALTER TYPE document_type ADD VALUE IF NOT EXISTS 'deposit_invoice';

-- 2. Table de configuration de la numérotation automatique
CREATE TABLE IF NOT EXISTS public.numerotation_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type_document TEXT NOT NULL UNIQUE,
  prefixe TEXT NOT NULL,
  format TEXT NOT NULL DEFAULT '{PREFIX}-{YEAR}-{SEQ}',
  dernier_numero INTEGER DEFAULT 0,
  annee_courante INTEGER DEFAULT EXTRACT(YEAR FROM NOW())::INTEGER,
  reset_annuel BOOLEAN DEFAULT true,
  padding INTEGER DEFAULT 3,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Insérer les configurations par défaut
INSERT INTO public.numerotation_config (type_document, prefixe, format) VALUES 
  ('quote', 'DEV', '{PREFIX}-{YEAR}-{SEQ}'),
  ('deposit_invoice', 'ACO', '{PREFIX}-{YEAR}-{SEQ}'),
  ('invoice', 'FAC', '{PREFIX}-{YEAR}-{SEQ}')
ON CONFLICT (type_document) DO NOTHING;

-- 3. Table des lignes de documents (prestations)
CREATE TABLE IF NOT EXISTS public.lignes_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id UUID REFERENCES public.documents(id) ON DELETE CASCADE,
  etape_accompagnement_id UUID REFERENCES public.etapes_accompagnement(id),
  description TEXT NOT NULL,
  quantite NUMERIC(10,2) DEFAULT 1,
  unite TEXT DEFAULT 'forfait',
  prix_unitaire NUMERIC(12,2) NOT NULL,
  ordre INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Nouvelles colonnes pour les documents
ALTER TABLE public.documents 
  ADD COLUMN IF NOT EXISTS numero_document TEXT,
  ADD COLUMN IF NOT EXISTS taux_tva NUMERIC(5,2) DEFAULT 20,
  ADD COLUMN IF NOT EXISTS montant_ht NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS montant_tva NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS montant_ttc NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS conditions_paiement TEXT,
  ADD COLUMN IF NOT EXISTS validite_jours INTEGER DEFAULT 30,
  ADD COLUMN IF NOT EXISTS date_echeance DATE,
  ADD COLUMN IF NOT EXISTS document_parent_id UUID REFERENCES public.documents(id),
  ADD COLUMN IF NOT EXISTS pourcentage_acompte NUMERIC(5,2),
  ADD COLUMN IF NOT EXISTS montant_acompte NUMERIC(12,2),
  ADD COLUMN IF NOT EXISTS notes TEXT,
  ADD COLUMN IF NOT EXISTS type_document TEXT;

-- Créer un index unique sur numero_document (seulement si non nul)
CREATE UNIQUE INDEX IF NOT EXISTS idx_documents_numero_unique 
  ON public.documents(numero_document) WHERE numero_document IS NOT NULL;

-- 5. Fonction pour générer le prochain numéro de document
CREATE OR REPLACE FUNCTION public.get_next_document_number(doc_type TEXT)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  config numerotation_config%ROWTYPE;
  current_year INTEGER := EXTRACT(YEAR FROM NOW())::INTEGER;
  next_seq INTEGER;
  result TEXT;
BEGIN
  -- Récupérer la config avec lock
  SELECT * INTO config FROM numerotation_config WHERE type_document = doc_type FOR UPDATE;
  
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Configuration de numérotation non trouvée pour le type: %', doc_type;
  END IF;
  
  -- Reset si nouvelle année
  IF config.reset_annuel AND config.annee_courante < current_year THEN
    UPDATE numerotation_config 
    SET dernier_numero = 0, annee_courante = current_year, updated_at = now()
    WHERE type_document = doc_type;
    config.dernier_numero := 0;
    config.annee_courante := current_year;
  END IF;
  
  -- Incrémenter
  next_seq := config.dernier_numero + 1;
  UPDATE numerotation_config 
  SET dernier_numero = next_seq, updated_at = now()
  WHERE type_document = doc_type;
  
  -- Formater le numéro
  result := config.format;
  result := REPLACE(result, '{PREFIX}', config.prefixe);
  result := REPLACE(result, '{YEAR}', current_year::TEXT);
  result := REPLACE(result, '{SEQ}', LPAD(next_seq::TEXT, config.padding, '0'));
  
  RETURN result;
END;
$$;

-- 6. Fonction pour obtenir un aperçu du prochain numéro (sans incrémenter)
CREATE OR REPLACE FUNCTION public.preview_next_document_number(doc_type TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  config numerotation_config%ROWTYPE;
  current_year INTEGER := EXTRACT(YEAR FROM NOW())::INTEGER;
  next_seq INTEGER;
  result TEXT;
BEGIN
  SELECT * INTO config FROM numerotation_config WHERE type_document = doc_type;
  
  IF NOT FOUND THEN
    RETURN 'N/A';
  END IF;
  
  -- Simuler le reset annuel pour l'aperçu
  IF config.reset_annuel AND config.annee_courante < current_year THEN
    next_seq := 1;
  ELSE
    next_seq := config.dernier_numero + 1;
  END IF;
  
  -- Formater le numéro
  result := config.format;
  result := REPLACE(result, '{PREFIX}', config.prefixe);
  result := REPLACE(result, '{YEAR}', current_year::TEXT);
  result := REPLACE(result, '{SEQ}', LPAD(next_seq::TEXT, config.padding, '0'));
  
  RETURN result;
END;
$$;

-- 7. Fonction pour calculer les totaux des acomptes pour un devis
CREATE OR REPLACE FUNCTION public.get_deposit_total_for_quote(quote_id UUID)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  total NUMERIC := 0;
BEGIN
  SELECT COALESCE(SUM(montant_ttc), 0) INTO total
  FROM documents
  WHERE document_parent_id = quote_id 
    AND type_document = 'deposit_invoice'
    AND statut != 'archive';
  
  RETURN total;
END;
$$;

-- 8. RLS pour numerotation_config
ALTER TABLE public.numerotation_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage numerotation config"
  ON public.numerotation_config FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Authenticated can view numerotation config"
  ON public.numerotation_config FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- 9. RLS pour lignes_documents
ALTER TABLE public.lignes_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage lignes_documents"
  ON public.lignes_documents FOR ALL
  USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Clients can view their lignes_documents"
  ON public.lignes_documents FOR SELECT
  USING (
    document_id IN (
      SELECT id FROM documents WHERE client_id = get_user_client_id()
    )
  );

-- 10. Trigger pour mettre à jour updated_at sur numerotation_config
CREATE OR REPLACE FUNCTION public.update_numerotation_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_numerotation_updated_at ON public.numerotation_config;
CREATE TRIGGER trigger_update_numerotation_updated_at
  BEFORE UPDATE ON public.numerotation_config
  FOR EACH ROW
  EXECUTE FUNCTION public.update_numerotation_updated_at();