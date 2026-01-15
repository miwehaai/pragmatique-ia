-- Table pour stocker les modèles de documents personnalisables
CREATE TABLE public.modeles_pdf (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  type_document TEXT NOT NULL UNIQUE,
  nom_affiche TEXT NOT NULL,
  description TEXT,
  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  blocs JSONB NOT NULL DEFAULT '[]'::jsonb,
  styles_globaux JSONB NOT NULL DEFAULT '{}'::jsonb,
  actif BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.modeles_pdf ENABLE ROW LEVEL SECURITY;

-- Policy for admins only (using EXISTS pattern)
CREATE POLICY "Admins can manage PDF templates"
ON public.modeles_pdf
FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_roles.user_id = auth.uid()
    AND user_roles.role = 'admin'
  )
);

-- Trigger for updated_at
CREATE TRIGGER update_modeles_pdf_updated_at
BEFORE UPDATE ON public.modeles_pdf
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default templates for all document types
INSERT INTO public.modeles_pdf (type_document, nom_affiche, description, configuration, blocs, styles_globaux)
VALUES 
  ('quote', 'Devis', 'Modèle de devis commercial', 
    '{"showLogo": true, "logoPosition": "left", "showHeader": true, "showFooter": true}'::jsonb,
    '[
      {"id": "header", "type": "header", "label": "En-tête", "order": 0, "visible": true, "locked": false},
      {"id": "client_info", "type": "client_info", "label": "Informations client", "order": 1, "visible": true, "locked": false},
      {"id": "document_info", "type": "document_info", "label": "Informations document", "order": 2, "visible": true, "locked": false},
      {"id": "items_table", "type": "items_table", "label": "Tableau des prestations", "order": 3, "visible": true, "locked": true},
      {"id": "totals", "type": "totals", "label": "Totaux", "order": 4, "visible": true, "locked": true},
      {"id": "payment_terms", "type": "payment_terms", "label": "Conditions de paiement", "order": 5, "visible": true, "locked": false},
      {"id": "validity", "type": "validity", "label": "Validité", "order": 6, "visible": true, "locked": false},
      {"id": "notes", "type": "notes", "label": "Notes", "order": 7, "visible": true, "locked": false},
      {"id": "signature_zone", "type": "signature_zone", "label": "Zone signature", "order": 8, "visible": true, "locked": false},
      {"id": "footer", "type": "footer", "label": "Pied de page", "order": 9, "visible": true, "locked": false}
    ]'::jsonb,
    '{"primaryColor": "#0891b2", "secondaryColor": "#f0f9ff", "fontFamily": "helvetica", "fontSize": 10, "headerFontSize": 24, "titleFontSize": 14}'::jsonb
  ),
  ('invoice', 'Facture', 'Modèle de facture standard',
    '{"showLogo": true, "logoPosition": "left", "showHeader": true, "showFooter": true}'::jsonb,
    '[
      {"id": "header", "type": "header", "label": "En-tête", "order": 0, "visible": true, "locked": false},
      {"id": "client_info", "type": "client_info", "label": "Informations client", "order": 1, "visible": true, "locked": false},
      {"id": "document_info", "type": "document_info", "label": "Informations document", "order": 2, "visible": true, "locked": false},
      {"id": "items_table", "type": "items_table", "label": "Tableau des prestations", "order": 3, "visible": true, "locked": true},
      {"id": "totals", "type": "totals", "label": "Totaux", "order": 4, "visible": true, "locked": true},
      {"id": "payment_info", "type": "payment_info", "label": "Informations de paiement", "order": 5, "visible": true, "locked": false},
      {"id": "due_date", "type": "due_date", "label": "Date échéance", "order": 6, "visible": true, "locked": false},
      {"id": "notes", "type": "notes", "label": "Notes", "order": 7, "visible": true, "locked": false},
      {"id": "footer", "type": "footer", "label": "Pied de page", "order": 8, "visible": true, "locked": false}
    ]'::jsonb,
    '{"primaryColor": "#0891b2", "secondaryColor": "#f0f9ff", "fontFamily": "helvetica", "fontSize": 10, "headerFontSize": 24, "titleFontSize": 14}'::jsonb
  ),
  ('deposit_invoice', 'Facture d''acompte', 'Modèle de facture d''acompte',
    '{"showLogo": true, "logoPosition": "left", "showHeader": true, "showFooter": true}'::jsonb,
    '[
      {"id": "header", "type": "header", "label": "En-tête", "order": 0, "visible": true, "locked": false},
      {"id": "client_info", "type": "client_info", "label": "Informations client", "order": 1, "visible": true, "locked": false},
      {"id": "document_info", "type": "document_info", "label": "Informations document", "order": 2, "visible": true, "locked": false},
      {"id": "deposit_reference", "type": "deposit_reference", "label": "Référence devis", "order": 3, "visible": true, "locked": false},
      {"id": "deposit_amounts", "type": "deposit_amounts", "label": "Montants acompte", "order": 4, "visible": true, "locked": true},
      {"id": "payment_info", "type": "payment_info", "label": "Informations de paiement", "order": 5, "visible": true, "locked": false},
      {"id": "notes", "type": "notes", "label": "Notes", "order": 6, "visible": true, "locked": false},
      {"id": "footer", "type": "footer", "label": "Pied de page", "order": 7, "visible": true, "locked": false}
    ]'::jsonb,
    '{"primaryColor": "#0891b2", "secondaryColor": "#f0f9ff", "fontFamily": "helvetica", "fontSize": 10, "headerFontSize": 24, "titleFontSize": 14}'::jsonb
  ),
  ('nda', 'NDA', 'Accord de non-divulgation',
    '{"showLogo": true, "logoPosition": "center", "showHeader": true, "showFooter": true}'::jsonb,
    '[
      {"id": "header", "type": "header", "label": "En-tête", "order": 0, "visible": true, "locked": false},
      {"id": "title", "type": "title", "label": "Titre document", "order": 1, "visible": true, "locked": false},
      {"id": "parties", "type": "parties", "label": "Parties", "order": 2, "visible": true, "locked": false},
      {"id": "articles", "type": "articles", "label": "Articles", "order": 3, "visible": true, "locked": false},
      {"id": "signature_zone", "type": "signature_zone", "label": "Zone signature", "order": 4, "visible": true, "locked": false},
      {"id": "footer", "type": "footer", "label": "Pied de page", "order": 5, "visible": true, "locked": false}
    ]'::jsonb,
    '{"primaryColor": "#0891b2", "secondaryColor": "#f0f9ff", "fontFamily": "helvetica", "fontSize": 10, "headerFontSize": 20, "titleFontSize": 14}'::jsonb
  ),
  ('subcontract', 'Contrat sous-traitance', 'Contrat de sous-traitance',
    '{"showLogo": true, "logoPosition": "center", "showHeader": true, "showFooter": true}'::jsonb,
    '[
      {"id": "header", "type": "header", "label": "En-tête", "order": 0, "visible": true, "locked": false},
      {"id": "title", "type": "title", "label": "Titre document", "order": 1, "visible": true, "locked": false},
      {"id": "parties", "type": "parties", "label": "Parties", "order": 2, "visible": true, "locked": false},
      {"id": "articles", "type": "articles", "label": "Articles", "order": 3, "visible": true, "locked": false},
      {"id": "signature_zone", "type": "signature_zone", "label": "Zone signature", "order": 4, "visible": true, "locked": false},
      {"id": "footer", "type": "footer", "label": "Pied de page", "order": 5, "visible": true, "locked": false}
    ]'::jsonb,
    '{"primaryColor": "#0891b2", "secondaryColor": "#f0f9ff", "fontFamily": "helvetica", "fontSize": 10, "headerFontSize": 20, "titleFontSize": 14}'::jsonb
  ),
  ('support_contract', 'Contrat support', 'Contrat de support et maintenance',
    '{"showLogo": true, "logoPosition": "center", "showHeader": true, "showFooter": true}'::jsonb,
    '[
      {"id": "header", "type": "header", "label": "En-tête", "order": 0, "visible": true, "locked": false},
      {"id": "title", "type": "title", "label": "Titre document", "order": 1, "visible": true, "locked": false},
      {"id": "parties", "type": "parties", "label": "Parties", "order": 2, "visible": true, "locked": false},
      {"id": "articles", "type": "articles", "label": "Articles", "order": 3, "visible": true, "locked": false},
      {"id": "signature_zone", "type": "signature_zone", "label": "Zone signature", "order": 4, "visible": true, "locked": false},
      {"id": "footer", "type": "footer", "label": "Pied de page", "order": 5, "visible": true, "locked": false}
    ]'::jsonb,
    '{"primaryColor": "#0891b2", "secondaryColor": "#f0f9ff", "fontFamily": "helvetica", "fontSize": 10, "headerFontSize": 20, "titleFontSize": 14}'::jsonb
  );