-- Phase 1: Étendre l'enum app_role avec les nouveaux rôles partenaires
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'apporteur_affaires';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'consultant_bpi';

-- Créer l'enum pour le type de partenaire
CREATE TYPE public.partner_type AS ENUM ('apporteur_affaires', 'consultant_bpi', 'expert_ia', 'formateur');

-- Créer l'enum pour le statut partenaire
CREATE TYPE public.partner_status AS ENUM ('en_attente', 'actif', 'suspendu', 'inactif');

-- Créer l'enum pour le statut de commission
CREATE TYPE public.commission_status AS ENUM ('a_payer', 'payee', 'annulee');

-- Créer l'enum pour le statut de demande partenaire
CREATE TYPE public.partner_request_status AS ENUM ('en_attente', 'approuvee', 'refusee');

-- Phase 2: Table des partenaires
CREATE TABLE public.partenaires (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    type_partenaire public.partner_type NOT NULL,
    nom_complet TEXT NOT NULL,
    email TEXT NOT NULL,
    telephone TEXT,
    nom_structure TEXT,
    siret TEXT,
    site_web TEXT,
    adresse TEXT,
    taux_commission NUMERIC(5,2) DEFAULT 10.00,
    statut public.partner_status NOT NULL DEFAULT 'en_attente',
    date_activation TIMESTAMP WITH TIME ZONE,
    notes_internes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table des demandes de partenariat
CREATE TABLE public.partner_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type_partenaire public.partner_type NOT NULL,
    nom_complet TEXT NOT NULL,
    email TEXT NOT NULL,
    telephone TEXT,
    nom_structure TEXT,
    siret TEXT,
    site_web TEXT,
    message TEXT,
    statut public.partner_request_status NOT NULL DEFAULT 'en_attente',
    date_demande TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    date_traitement TIMESTAMP WITH TIME ZONE,
    traite_par TEXT,
    notes_admin TEXT,
    partenaire_id UUID REFERENCES public.partenaires(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table des commissions (pour apporteurs d'affaires)
CREATE TABLE public.commissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    partenaire_id UUID NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    document_id UUID REFERENCES public.documents(id) ON DELETE SET NULL,
    montant_base NUMERIC(12,2) NOT NULL,
    taux_applique NUMERIC(5,2) NOT NULL,
    montant_commission NUMERIC(12,2) NOT NULL,
    statut public.commission_status NOT NULL DEFAULT 'a_payer',
    date_calcul TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    date_reglement TIMESTAMP WITH TIME ZONE,
    reference_paiement TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Table d'accès projets pour consultants BPI
CREATE TABLE public.acces_projets_bpi (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    consultant_id UUID NOT NULL REFERENCES public.partenaires(id) ON DELETE CASCADE,
    projet_id UUID NOT NULL REFERENCES public.projets(id) ON DELETE CASCADE,
    date_debut DATE NOT NULL DEFAULT CURRENT_DATE,
    date_fin DATE,
    role_mission TEXT,
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    UNIQUE(consultant_id, projet_id)
);

-- Ajouter la colonne apporteur_id sur clients
ALTER TABLE public.clients ADD COLUMN IF NOT EXISTS apporteur_id UUID REFERENCES public.partenaires(id) ON DELETE SET NULL;

-- Ajouter la colonne apporteur_id sur leads
ALTER TABLE public.leads ADD COLUMN IF NOT EXISTS apporteur_id UUID REFERENCES public.partenaires(id) ON DELETE SET NULL;

-- Enable RLS on all new tables
ALTER TABLE public.partenaires ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.partner_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.acces_projets_bpi ENABLE ROW LEVEL SECURITY;

-- RLS Policies for partenaires
CREATE POLICY "Admins can manage partenaires"
ON public.partenaires FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Partners can view their own profile"
ON public.partenaires FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "Partners can update their own profile"
ON public.partenaires FOR UPDATE
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- RLS Policies for partner_requests
CREATE POLICY "Admins can manage partner_requests"
ON public.partner_requests FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Anyone can submit partner request"
ON public.partner_requests FOR INSERT
WITH CHECK (true);

-- RLS Policies for commissions
CREATE POLICY "Admins can manage commissions"
ON public.commissions FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Partners can view their own commissions"
ON public.commissions FOR SELECT
USING (partenaire_id IN (
    SELECT id FROM public.partenaires WHERE user_id = auth.uid()
));

-- RLS Policies for acces_projets_bpi
CREATE POLICY "Admins can manage acces_projets_bpi"
ON public.acces_projets_bpi FOR ALL
USING (has_role(auth.uid(), 'admin'));

CREATE POLICY "Consultants can view their project access"
ON public.acces_projets_bpi FOR SELECT
USING (consultant_id IN (
    SELECT id FROM public.partenaires WHERE user_id = auth.uid()
));

-- Function to get partner id for current user
CREATE OR REPLACE FUNCTION public.get_partner_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT id 
    FROM public.partenaires 
    WHERE user_id = auth.uid() AND statut = 'actif'
    LIMIT 1
$$;

-- Function to check if user is an apporteur d'affaires
CREATE OR REPLACE FUNCTION public.is_apporteur_affaires()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.partenaires 
        WHERE user_id = auth.uid() 
        AND type_partenaire = 'apporteur_affaires'
        AND statut = 'actif'
    )
$$;

-- Function to check if user is a consultant BPI
CREATE OR REPLACE FUNCTION public.is_consultant_bpi()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.partenaires 
        WHERE user_id = auth.uid() 
        AND type_partenaire = 'consultant_bpi'
        AND statut = 'actif'
    )
$$;

-- Vue limitée des clients pour les apporteurs d'affaires (sans données sensibles)
CREATE OR REPLACE VIEW public.clients_vue_partenaires AS
SELECT 
    c.id,
    c.nom_entreprise,
    c.secteur_activite,
    c.created_at,
    c.apporteur_id,
    -- On ne montre PAS : siret, email_contact, telephone_contact, adresse, session_timeout_minutes
    (SELECT COUNT(*) FROM public.projets p WHERE p.client_id = c.id) as nb_projets,
    (SELECT COALESCE(SUM(com.montant_commission), 0) FROM public.commissions com WHERE com.client_id = c.id AND com.partenaire_id = c.apporteur_id) as total_commissions
FROM public.clients c;

-- RLS sur la vue (via les tables sous-jacentes) - les apporteurs ne voient que leurs clients
CREATE POLICY "Apporteurs can view their referred clients"
ON public.clients FOR SELECT
USING (
    apporteur_id IN (SELECT id FROM public.partenaires WHERE user_id = auth.uid())
);

-- Triggers pour updated_at
CREATE TRIGGER update_partenaires_updated_at
BEFORE UPDATE ON public.partenaires
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_partner_requests_updated_at
BEFORE UPDATE ON public.partner_requests
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_commissions_updated_at
BEFORE UPDATE ON public.commissions
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_acces_projets_bpi_updated_at
BEFORE UPDATE ON public.acces_projets_bpi
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();