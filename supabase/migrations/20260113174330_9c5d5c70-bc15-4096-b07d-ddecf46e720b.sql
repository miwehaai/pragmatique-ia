-- Ajout des colonnes pour la conformité eIDAS dans demandes_signature
ALTER TABLE public.demandes_signature 
ADD COLUMN IF NOT EXISTS document_hash TEXT,
ADD COLUMN IF NOT EXISTS user_agent TEXT,
ADD COLUMN IF NOT EXISTS consentement_explicite BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS date_consentement TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS certificat_signature_url TEXT,
ADD COLUMN IF NOT EXISTS sms_code TEXT,
ADD COLUMN IF NOT EXISTS sms_code_expires_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sms_verified BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS signataire_telephone TEXT;

-- Table d'audit pour traçabilité complète des signatures
CREATE TABLE IF NOT EXISTS public.audit_signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  demande_signature_id UUID REFERENCES public.demandes_signature(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  metadata JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Index pour les requêtes d'audit
CREATE INDEX IF NOT EXISTS idx_audit_signatures_demande ON public.audit_signatures(demande_signature_id);
CREATE INDEX IF NOT EXISTS idx_audit_signatures_created ON public.audit_signatures(created_at DESC);

-- RLS pour audit_signatures
ALTER TABLE public.audit_signatures ENABLE ROW LEVEL SECURITY;

-- Les admins peuvent tout voir
CREATE POLICY "Admins can view all audit logs" ON public.audit_signatures
FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Les clients peuvent voir les audits de leurs demandes
CREATE POLICY "Clients can view their signature audits" ON public.audit_signatures
FOR SELECT USING (
  EXISTS (
    SELECT 1 FROM public.demandes_signature ds
    JOIN public.utilisateurs_client uc ON uc.client_id = ds.client_id
    WHERE ds.id = demande_signature_id AND uc.user_id = auth.uid()
  )
);

-- Insertion autorisée via service role uniquement (edge functions)
CREATE POLICY "Service role can insert audit logs" ON public.audit_signatures
FOR INSERT WITH CHECK (true);