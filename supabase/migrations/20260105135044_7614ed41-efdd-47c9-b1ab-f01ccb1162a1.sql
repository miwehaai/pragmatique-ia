-- =============================================
-- PORTAIL CLIENT AI-PARTNERS - BASE DE DONNÉES COMPLÈTE
-- =============================================

-- 1. ENUMS pour les statuts et types
-- =============================================

CREATE TYPE public.client_user_role AS ENUM ('admin_client', 'utilisateur', 'referent_ia', 'finance');
CREATE TYPE public.auth_mode AS ENUM ('email', 'telephone', 'google');
CREATE TYPE public.demande_statut AS ENUM ('nouveau', 'en_contact', 'qualifie', 'refuse', 'converti');
CREATE TYPE public.taille_entreprise AS ENUM ('TPE', 'PME', 'ETI', 'grand_groupe');
CREATE TYPE public.projet_statut AS ENUM ('en_preparation', 'en_cours', 'suspendu', 'termine');
CREATE TYPE public.etape_statut AS ENUM ('non_demarree', 'en_cours', 'terminee');
CREATE TYPE public.document_statut AS ENUM ('brouillon', 'valide', 'signe', 'archive');
CREATE TYPE public.workflow_statut AS ENUM ('brouillon', 'en_test', 'production');
CREATE TYPE public.feedback_type AS ENUM ('positif', 'negatif', 'suggestion');
CREATE TYPE public.suggestion_type AS ENUM ('performance', 'qualite', 'securite');
CREATE TYPE public.priorite AS ENUM ('basse', 'normale', 'haute');
CREATE TYPE public.ticket_statut AS ENUM ('ouvert', 'en_cours', 'en_attente_client', 'resolu');
CREATE TYPE public.ticket_categorie AS ENUM ('bug', 'amelioration', 'question', 'formation');
CREATE TYPE public.plan_type AS ENUM ('essentiel', 'pro', 'entreprise', 'sur_mesure');
CREATE TYPE public.frequence_document AS ENUM ('unique', 'annuel', 'ponctuel');
CREATE TYPE public.niveau_complexite AS ENUM ('simple', 'intermediaire', 'avance');
CREATE TYPE public.niveau_formation AS ENUM ('debutant', 'intermediaire', 'avance');
CREATE TYPE public.type_contenu AS ENUM ('video', 'pdf', 'article', 'replay');
CREATE TYPE public.categorie_ressource AS ENUM ('prompts', 'modeles', 'scripts', 'workflows');

-- 2. TABLE: clients
-- =============================================
CREATE TABLE public.clients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom_entreprise TEXT NOT NULL,
    siret TEXT,
    secteur_activite TEXT,
    email_contact TEXT NOT NULL,
    telephone_contact TEXT,
    adresse TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;

-- 3. TABLE: equipes_client
-- =============================================
CREATE TABLE public.equipes_client (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    nom_equipe TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.equipes_client ENABLE ROW LEVEL SECURITY;

-- 4. TABLE: utilisateurs_client (profils liés aux users auth)
-- =============================================
CREATE TABLE public.utilisateurs_client (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    nom_complet TEXT NOT NULL,
    email TEXT NOT NULL,
    telephone TEXT,
    role_client public.client_user_role NOT NULL DEFAULT 'utilisateur',
    equipe_id UUID REFERENCES public.equipes_client(id) ON DELETE SET NULL,
    mode_auth public.auth_mode NOT NULL DEFAULT 'email',
    google_id TEXT,
    derniere_connexion TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(user_id)
);

ALTER TABLE public.utilisateurs_client ENABLE ROW LEVEL SECURITY;

-- 5. TABLE: demandes_inscription
-- =============================================
CREATE TABLE public.demandes_inscription (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    nom_entreprise TEXT NOT NULL,
    siret TEXT,
    secteur_activite TEXT,
    nom_contact TEXT NOT NULL,
    email_contact TEXT NOT NULL,
    telephone_contact TEXT,
    taille_entreprise public.taille_entreprise,
    besoins_principaux TEXT,
    origine_demande TEXT,
    statut public.demande_statut NOT NULL DEFAULT 'nouveau',
    date_demande TIMESTAMPTZ NOT NULL DEFAULT now(),
    notes_internes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.demandes_inscription ENABLE ROW LEVEL SECURITY;

-- 6. TABLE: etapes_accompagnement
-- =============================================
CREATE TABLE public.etapes_accompagnement (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    libelle TEXT NOT NULL,
    description TEXT,
    ordre INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.etapes_accompagnement ENABLE ROW LEVEL SECURITY;

-- 7. TABLE: projets
-- =============================================
CREATE TABLE public.projets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    nom_projet TEXT NOT NULL,
    date_debut DATE,
    statut public.projet_statut NOT NULL DEFAULT 'en_preparation',
    etape_actuelle_id UUID REFERENCES public.etapes_accompagnement(id),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.projets ENABLE ROW LEVEL SECURITY;

-- 8. TABLE: avancements_projet
-- =============================================
CREATE TABLE public.avancements_projet (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    projet_id UUID NOT NULL REFERENCES public.projets(id) ON DELETE CASCADE,
    etape_id UUID NOT NULL REFERENCES public.etapes_accompagnement(id) ON DELETE CASCADE,
    statut public.etape_statut NOT NULL DEFAULT 'non_demarree',
    date_debut TIMESTAMPTZ,
    date_fin TIMESTAMPTZ,
    commentaire TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(projet_id, etape_id)
);

ALTER TABLE public.avancements_projet ENABLE ROW LEVEL SECURITY;

-- 9. TABLE: etapes_onboarding
-- =============================================
CREATE TABLE public.etapes_onboarding (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    libelle TEXT NOT NULL,
    ordre INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.etapes_onboarding ENABLE ROW LEVEL SECURITY;

-- 10. TABLE: etats_onboarding
-- =============================================
CREATE TABLE public.etats_onboarding (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    utilisateur_id UUID NOT NULL REFERENCES public.utilisateurs_client(id) ON DELETE CASCADE,
    etape_onboarding_id UUID NOT NULL REFERENCES public.etapes_onboarding(id) ON DELETE CASCADE,
    statut public.etape_statut NOT NULL DEFAULT 'non_demarree',
    date_mise_a_jour TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(utilisateur_id, etape_onboarding_id)
);

ALTER TABLE public.etats_onboarding ENABLE ROW LEVEL SECURITY;

-- 11. TABLE: modeles_document
-- =============================================
CREATE TABLE public.modeles_document (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_interne TEXT NOT NULL UNIQUE,
    titre TEXT NOT NULL,
    description TEXT,
    categorie TEXT,
    type_contenu TEXT,
    sections JSONB,
    variables_disponibles JSONB,
    visible_client BOOLEAN NOT NULL DEFAULT true,
    visible_admin BOOLEAN NOT NULL DEFAULT true,
    genere_pdf BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.modeles_document ENABLE ROW LEVEL SECURITY;

-- 12. TABLE: documents (Documents AI-Partners pour clients)
-- =============================================
CREATE TABLE public.documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    modele_id UUID REFERENCES public.modeles_document(id) ON DELETE SET NULL,
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
    titre_affiche TEXT NOT NULL,
    categorie TEXT,
    contenu_rempli TEXT,
    fichier_joint TEXT,
    statut public.document_statut NOT NULL DEFAULT 'brouillon',
    cree_par TEXT,
    visible_client BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

-- 13. TABLE: types_document_client
-- =============================================
CREATE TABLE public.types_document_client (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code_interne TEXT NOT NULL UNIQUE,
    titre TEXT NOT NULL,
    description TEXT,
    categorie TEXT,
    obligatoire BOOLEAN NOT NULL DEFAULT false,
    frequence public.frequence_document NOT NULL DEFAULT 'unique',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.types_document_client ENABLE ROW LEVEL SECURITY;

-- 14. TABLE: documents_client (documents fournis par le client)
-- =============================================
CREATE TABLE public.documents_client (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
    type_document_id UUID REFERENCES public.types_document_client(id) ON DELETE SET NULL,
    fichier TEXT,
    commentaire_client TEXT,
    valide_admin BOOLEAN NOT NULL DEFAULT false,
    commentaire_admin TEXT,
    date_upload TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.documents_client ENABLE ROW LEVEL SECURITY;

-- 15. TABLE: workflows_ia
-- =============================================
CREATE TABLE public.workflows_ia (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    projet_id UUID NOT NULL REFERENCES public.projets(id) ON DELETE CASCADE,
    nom_workflow TEXT NOT NULL,
    objectif TEXT,
    processus_concerne TEXT,
    declencheur TEXT,
    entrees TEXT,
    actions TEXT,
    sorties TEXT,
    outils_impliques TEXT,
    acteurs TEXT,
    statut public.workflow_statut NOT NULL DEFAULT 'brouillon',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.workflows_ia ENABLE ROW LEVEL SECURITY;

-- 16. TABLE: agents_ia
-- =============================================
CREATE TABLE public.agents_ia (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    projet_id UUID NOT NULL REFERENCES public.projets(id) ON DELETE CASCADE,
    nom_agent TEXT NOT NULL,
    mission TEXT,
    utilisateurs_finaux TEXT,
    instructions TEXT,
    variables TEXT,
    sources_donnees TEXT,
    limites TEXT,
    version TEXT,
    date_mise_en_production DATE,
    lien_interface TEXT,
    actif BOOLEAN NOT NULL DEFAULT false,
    est_assistant_portail BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.agents_ia ENABLE ROW LEVEL SECURITY;

-- 17. TABLE: feedbacks_agent
-- =============================================
CREATE TABLE public.feedbacks_agent (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID NOT NULL REFERENCES public.agents_ia(id) ON DELETE CASCADE,
    utilisateur_id UUID NOT NULL REFERENCES public.utilisateurs_client(id) ON DELETE CASCADE,
    date TIMESTAMPTZ NOT NULL DEFAULT now(),
    type_feedback public.feedback_type NOT NULL,
    commentaire TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.feedbacks_agent ENABLE ROW LEVEL SECURITY;

-- 18. TABLE: monitoring_ia
-- =============================================
CREATE TABLE public.monitoring_ia (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID NOT NULL REFERENCES public.agents_ia(id) ON DELETE CASCADE,
    periode TEXT NOT NULL,
    nb_requetes INTEGER NOT NULL DEFAULT 0,
    temps_moyen_reponse_ms INTEGER,
    taux_erreur DECIMAL(5,2),
    score_satisfaction DECIMAL(3,2),
    commentaires TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(agent_id, periode)
);

ALTER TABLE public.monitoring_ia ENABLE ROW LEVEL SECURITY;

-- 19. TABLE: suggestions_ia_ops
-- =============================================
CREATE TABLE public.suggestions_ia_ops (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_id UUID NOT NULL REFERENCES public.agents_ia(id) ON DELETE CASCADE,
    periode TEXT,
    type_suggestion public.suggestion_type NOT NULL,
    contenu TEXT NOT NULL,
    priorite public.priorite NOT NULL DEFAULT 'normale',
    traite BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.suggestions_ia_ops ENABLE ROW LEVEL SECURITY;

-- 20. TABLE: impacts_ia (KPI)
-- =============================================
CREATE TABLE public.impacts_ia (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    projet_id UUID NOT NULL REFERENCES public.projets(id) ON DELETE CASCADE,
    periode TEXT NOT NULL,
    heures_economisees DECIMAL(10,2),
    taches_automatisees INTEGER,
    economie_estimee_euros DECIMAL(12,2),
    taux_adoption_interne DECIMAL(5,2),
    commentaire TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(projet_id, periode)
);

ALTER TABLE public.impacts_ia ENABLE ROW LEVEL SECURITY;

-- 21. TABLE: cles_api
-- =============================================
CREATE TABLE public.cles_api (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
    cle TEXT NOT NULL UNIQUE,
    date_generation TIMESTAMPTZ NOT NULL DEFAULT now(),
    date_expiration TIMESTAMPTZ NOT NULL,
    active BOOLEAN NOT NULL DEFAULT true,
    commentaire TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.cles_api ENABLE ROW LEVEL SECURITY;

-- 22. TABLE: licences
-- =============================================
CREATE TABLE public.licences (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
    plan public.plan_type NOT NULL DEFAULT 'essentiel',
    nb_utilisateurs_autorises INTEGER NOT NULL DEFAULT 1,
    nb_agents_autorises INTEGER NOT NULL DEFAULT 1,
    date_debut DATE NOT NULL,
    date_fin DATE,
    actif BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.licences ENABLE ROW LEVEL SECURITY;

-- 23. TABLE: integrations
-- =============================================
CREATE TABLE public.integrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    nom TEXT NOT NULL,
    description TEXT,
    niveau_complexite public.niveau_complexite NOT NULL DEFAULT 'simple',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.integrations ENABLE ROW LEVEL SECURITY;

-- 24. TABLE: activations_integration
-- =============================================
CREATE TABLE public.activations_integration (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
    integration_id UUID NOT NULL REFERENCES public.integrations(id) ON DELETE CASCADE,
    date_activation TIMESTAMPTZ NOT NULL DEFAULT now(),
    actif BOOLEAN NOT NULL DEFAULT true,
    commentaire TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(client_id, projet_id, integration_id)
);

ALTER TABLE public.activations_integration ENABLE ROW LEVEL SECURITY;

-- 25. TABLE: modules_formation
-- =============================================
CREATE TABLE public.modules_formation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL UNIQUE,
    titre TEXT NOT NULL,
    description TEXT,
    niveau public.niveau_formation NOT NULL DEFAULT 'debutant',
    type_contenu public.type_contenu NOT NULL DEFAULT 'article',
    url_contenu TEXT,
    accessible_client BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.modules_formation ENABLE ROW LEVEL SECURITY;

-- 26. TABLE: progressions_formation
-- =============================================
CREATE TABLE public.progressions_formation (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    utilisateur_id UUID NOT NULL REFERENCES public.utilisateurs_client(id) ON DELETE CASCADE,
    module_id UUID NOT NULL REFERENCES public.modules_formation(id) ON DELETE CASCADE,
    statut public.etape_statut NOT NULL DEFAULT 'non_demarree',
    date_mise_a_jour TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(utilisateur_id, module_id)
);

ALTER TABLE public.progressions_formation ENABLE ROW LEVEL SECURITY;

-- 27. TABLE: ressources_exclusives
-- =============================================
CREATE TABLE public.ressources_exclusives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    titre TEXT NOT NULL,
    description TEXT,
    categorie public.categorie_ressource NOT NULL,
    url_telechargement TEXT,
    niveau_acces public.plan_type NOT NULL DEFAULT 'essentiel',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ressources_exclusives ENABLE ROW LEVEL SECURITY;

-- 28. TABLE: tests_sandbox
-- =============================================
CREATE TABLE public.tests_sandbox (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    projet_id UUID NOT NULL REFERENCES public.projets(id) ON DELETE CASCADE,
    agent_id UUID REFERENCES public.agents_ia(id) ON DELETE SET NULL,
    prompt_test TEXT NOT NULL,
    reponse_obtenue TEXT,
    date_test TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tests_sandbox ENABLE ROW LEVEL SECURITY;

-- 29. TABLE: tickets_support
-- =============================================
CREATE TABLE public.tickets_support (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
    projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
    categorie public.ticket_categorie NOT NULL DEFAULT 'question',
    titre TEXT NOT NULL,
    description TEXT,
    statut public.ticket_statut NOT NULL DEFAULT 'ouvert',
    priorite public.priorite NOT NULL DEFAULT 'normale',
    cree_par TEXT,
    assigne_a TEXT,
    date_cloture TIMESTAMPTZ,
    commentaires_internes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tickets_support ENABLE ROW LEVEL SECURITY;

-- 30. TABLE: journal_activite
-- =============================================
CREATE TABLE public.journal_activite (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type_objet TEXT NOT NULL,
    objet_id TEXT NOT NULL,
    action TEXT NOT NULL,
    effectue_par TEXT,
    date_action TIMESTAMPTZ NOT NULL DEFAULT now(),
    details TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.journal_activite ENABLE ROW LEVEL SECURITY;

-- =============================================
-- FONCTIONS HELPERS
-- =============================================

-- Fonction pour obtenir le client_id de l'utilisateur connecté
CREATE OR REPLACE FUNCTION public.get_user_client_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT client_id 
    FROM public.utilisateurs_client 
    WHERE user_id = auth.uid()
    LIMIT 1
$$;

-- Fonction pour vérifier si l'utilisateur est admin_client
CREATE OR REPLACE FUNCTION public.is_client_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.utilisateurs_client 
        WHERE user_id = auth.uid() 
        AND role_client = 'admin_client'
    )
$$;

-- Fonction pour vérifier si l'utilisateur est referent_ia
CREATE OR REPLACE FUNCTION public.is_referent_ia()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.utilisateurs_client 
        WHERE user_id = auth.uid() 
        AND role_client = 'referent_ia'
    )
$$;

-- Fonction pour vérifier si l'utilisateur est finance
CREATE OR REPLACE FUNCTION public.is_finance()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1 
        FROM public.utilisateurs_client 
        WHERE user_id = auth.uid() 
        AND role_client = 'finance'
    )
$$;

-- =============================================
-- POLITIQUES RLS - ADMINS AI-PARTNERS (superadmin)
-- =============================================

-- Clients
CREATE POLICY "Admins can manage clients" ON public.clients
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Client users can view their client" ON public.clients
    FOR SELECT USING (id = public.get_user_client_id());

-- Equipes client
CREATE POLICY "Admins can manage equipes" ON public.equipes_client
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Client users can view their equipes" ON public.equipes_client
    FOR SELECT USING (client_id = public.get_user_client_id());

-- Utilisateurs client
CREATE POLICY "Admins can manage utilisateurs_client" ON public.utilisateurs_client
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their own profile" ON public.utilisateurs_client
    FOR SELECT USING (user_id = auth.uid() OR client_id = public.get_user_client_id());

CREATE POLICY "Users can update their own profile" ON public.utilisateurs_client
    FOR UPDATE USING (user_id = auth.uid());

-- Demandes d'inscription (publiques en insert, admin en gestion)
CREATE POLICY "Anyone can create demande inscription" ON public.demandes_inscription
    FOR INSERT WITH CHECK (true);

CREATE POLICY "Admins can manage demandes" ON public.demandes_inscription
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Etapes accompagnement (lecture pour tous les auth, gestion admin)
CREATE POLICY "Authenticated can view etapes" ON public.etapes_accompagnement
    FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage etapes" ON public.etapes_accompagnement
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Projets
CREATE POLICY "Admins can manage projets" ON public.projets
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Client users can view their projets" ON public.projets
    FOR SELECT USING (client_id = public.get_user_client_id());

-- Avancements projet
CREATE POLICY "Admins can manage avancements" ON public.avancements_projet
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Client users can view their avancements" ON public.avancements_projet
    FOR SELECT USING (
        projet_id IN (SELECT id FROM public.projets WHERE client_id = public.get_user_client_id())
    );

-- Etapes onboarding
CREATE POLICY "Authenticated can view etapes_onboarding" ON public.etapes_onboarding
    FOR SELECT USING (auth.uid() IS NOT NULL);

CREATE POLICY "Admins can manage etapes_onboarding" ON public.etapes_onboarding
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Etats onboarding
CREATE POLICY "Admins can manage etats_onboarding" ON public.etats_onboarding
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view their onboarding" ON public.etats_onboarding
    FOR SELECT USING (
        utilisateur_id IN (SELECT id FROM public.utilisateurs_client WHERE user_id = auth.uid())
    );

CREATE POLICY "Users can update their onboarding" ON public.etats_onboarding
    FOR UPDATE USING (
        utilisateur_id IN (SELECT id FROM public.utilisateurs_client WHERE user_id = auth.uid())
    );

-- Modèles document
CREATE POLICY "Admins can manage modeles" ON public.modeles_document
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view visible modeles" ON public.modeles_document
    FOR SELECT USING (visible_client = true AND auth.uid() IS NOT NULL);

-- Documents
CREATE POLICY "Admins can manage documents" ON public.documents
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their documents" ON public.documents
    FOR SELECT USING (
        client_id = public.get_user_client_id() AND visible_client = true
    );

-- Types document client
CREATE POLICY "Admins can manage types_document" ON public.types_document_client
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view types_document" ON public.types_document_client
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- Documents client
CREATE POLICY "Admins can manage documents_client" ON public.documents_client
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can manage their documents" ON public.documents_client
    FOR ALL USING (client_id = public.get_user_client_id());

-- Workflows IA
CREATE POLICY "Admins can manage workflows" ON public.workflows_ia
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their workflows" ON public.workflows_ia
    FOR SELECT USING (
        projet_id IN (SELECT id FROM public.projets WHERE client_id = public.get_user_client_id())
        AND (public.is_client_admin() OR public.is_referent_ia())
    );

-- Agents IA
CREATE POLICY "Admins can manage agents" ON public.agents_ia
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their agents" ON public.agents_ia
    FOR SELECT USING (
        projet_id IN (SELECT id FROM public.projets WHERE client_id = public.get_user_client_id())
    );

-- Feedbacks agent
CREATE POLICY "Admins can manage feedbacks" ON public.feedbacks_agent
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can create feedbacks" ON public.feedbacks_agent
    FOR INSERT WITH CHECK (
        utilisateur_id IN (SELECT id FROM public.utilisateurs_client WHERE user_id = auth.uid())
    );

CREATE POLICY "Users can view their feedbacks" ON public.feedbacks_agent
    FOR SELECT USING (
        utilisateur_id IN (SELECT id FROM public.utilisateurs_client WHERE user_id = auth.uid())
    );

-- Monitoring IA
CREATE POLICY "Admins can manage monitoring" ON public.monitoring_ia
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their monitoring" ON public.monitoring_ia
    FOR SELECT USING (
        agent_id IN (
            SELECT a.id FROM public.agents_ia a
            JOIN public.projets p ON a.projet_id = p.id
            WHERE p.client_id = public.get_user_client_id()
        )
        AND (public.is_client_admin() OR public.is_referent_ia())
    );

-- Suggestions IA Ops
CREATE POLICY "Admins can manage suggestions" ON public.suggestions_ia_ops
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- Impacts IA
CREATE POLICY "Admins can manage impacts" ON public.impacts_ia
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their impacts" ON public.impacts_ia
    FOR SELECT USING (
        projet_id IN (SELECT id FROM public.projets WHERE client_id = public.get_user_client_id())
        AND (public.is_client_admin() OR public.is_referent_ia())
    );

-- Clés API
CREATE POLICY "Admins can manage cles_api" ON public.cles_api
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their api keys" ON public.cles_api
    FOR SELECT USING (
        client_id = public.get_user_client_id()
        AND (public.is_client_admin() OR public.is_referent_ia())
    );

-- Licences
CREATE POLICY "Admins can manage licences" ON public.licences
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their licences" ON public.licences
    FOR SELECT USING (client_id = public.get_user_client_id());

-- Intégrations
CREATE POLICY "Admins can manage integrations" ON public.integrations
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view integrations" ON public.integrations
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- Activations intégration
CREATE POLICY "Admins can manage activations" ON public.activations_integration
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view their activations" ON public.activations_integration
    FOR SELECT USING (
        client_id = public.get_user_client_id()
        AND (public.is_client_admin() OR public.is_referent_ia())
    );

-- Modules formation
CREATE POLICY "Admins can manage modules" ON public.modules_formation
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can view accessible modules" ON public.modules_formation
    FOR SELECT USING (accessible_client = true AND auth.uid() IS NOT NULL);

-- Progressions formation
CREATE POLICY "Admins can manage progressions" ON public.progressions_formation
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can manage their progressions" ON public.progressions_formation
    FOR ALL USING (
        utilisateur_id IN (SELECT id FROM public.utilisateurs_client WHERE user_id = auth.uid())
    );

-- Ressources exclusives
CREATE POLICY "Admins can manage ressources" ON public.ressources_exclusives
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Authenticated can view ressources" ON public.ressources_exclusives
    FOR SELECT USING (auth.uid() IS NOT NULL);

-- Tests sandbox
CREATE POLICY "Admins can manage tests" ON public.tests_sandbox
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can manage their tests" ON public.tests_sandbox
    FOR ALL USING (
        projet_id IN (SELECT id FROM public.projets WHERE client_id = public.get_user_client_id())
        AND (public.is_client_admin() OR public.is_referent_ia())
    );

-- Tickets support
CREATE POLICY "Admins can manage tickets" ON public.tickets_support
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Clients can manage their tickets" ON public.tickets_support
    FOR ALL USING (client_id = public.get_user_client_id());

-- Journal activité
CREATE POLICY "Admins can manage journal" ON public.journal_activite
    FOR ALL USING (public.has_role(auth.uid(), 'admin'));

-- =============================================
-- DONNÉES INITIALES - Étapes d'accompagnement
-- =============================================

INSERT INTO public.etapes_accompagnement (code, libelle, description, ordre) VALUES
    ('DEVIS', 'Devis', 'Établissement du devis et validation', 1),
    ('PAIEMENT', 'Paiement', 'Réception du paiement', 2),
    ('DIAGNOSTIC', 'Diagnostic', 'Analyse des besoins et processus actuels', 3),
    ('AUDIT', 'Audit', 'Audit approfondi des systèmes et données', 4),
    ('ROADMAP', 'Roadmap', 'Définition de la feuille de route IA', 5),
    ('FORMATION', 'Formation', 'Formation des équipes', 6),
    ('WORKFLOWS', 'Workflows IA', 'Conception et développement des workflows', 7),
    ('AGENTS', 'Agents IA', 'Développement et configuration des agents IA', 8),
    ('LIVRAISON', 'Livraison', 'Mise en production et livraison', 9),
    ('SUIVI', 'Suivi', 'Accompagnement et suivi post-livraison', 10);

-- =============================================
-- DONNÉES INITIALES - Étapes onboarding
-- =============================================

INSERT INTO public.etapes_onboarding (code, libelle, ordre) VALUES
    ('INFOS_ENTREPRISE', 'Informations entreprise', 1),
    ('UTILISATEURS', 'Gestion des utilisateurs', 2),
    ('PROCESSUS', 'Description des processus', 3),
    ('DOCUMENTS', 'Documents à fournir', 4),
    ('VALIDATION', 'Validation finale', 5);

-- =============================================
-- TRIGGER pour mise à jour automatique updated_at
-- =============================================

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

-- Appliquer le trigger à toutes les tables avec updated_at
CREATE TRIGGER update_clients_updated_at BEFORE UPDATE ON public.clients FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_utilisateurs_client_updated_at BEFORE UPDATE ON public.utilisateurs_client FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_demandes_inscription_updated_at BEFORE UPDATE ON public.demandes_inscription FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_projets_updated_at BEFORE UPDATE ON public.projets FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_avancements_projet_updated_at BEFORE UPDATE ON public.avancements_projet FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_modeles_document_updated_at BEFORE UPDATE ON public.modeles_document FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_documents_updated_at BEFORE UPDATE ON public.documents FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_documents_client_updated_at BEFORE UPDATE ON public.documents_client FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_workflows_ia_updated_at BEFORE UPDATE ON public.workflows_ia FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_agents_ia_updated_at BEFORE UPDATE ON public.agents_ia FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_monitoring_ia_updated_at BEFORE UPDATE ON public.monitoring_ia FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_suggestions_ia_ops_updated_at BEFORE UPDATE ON public.suggestions_ia_ops FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_impacts_ia_updated_at BEFORE UPDATE ON public.impacts_ia FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_licences_updated_at BEFORE UPDATE ON public.licences FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_modules_formation_updated_at BEFORE UPDATE ON public.modules_formation FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_ressources_exclusives_updated_at BEFORE UPDATE ON public.ressources_exclusives FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_tickets_support_updated_at BEFORE UPDATE ON public.tickets_support FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();