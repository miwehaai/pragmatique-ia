-- Table de configuration des étapes d'accompagnement par client
CREATE TABLE public.etapes_client (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID NOT NULL REFERENCES public.clients(id) ON DELETE CASCADE,
  etape_id UUID NOT NULL REFERENCES public.etapes_accompagnement(id) ON DELETE CASCADE,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(client_id, etape_id)
);

-- Commentaire sur la table
COMMENT ON TABLE public.etapes_client IS 'Configuration des étapes d''accompagnement actives par client';

-- Enable RLS
ALTER TABLE public.etapes_client ENABLE ROW LEVEL SECURITY;

-- Admins can manage all etapes_client
CREATE POLICY "Admins can manage etapes_client"
ON public.etapes_client
FOR ALL
USING (public.has_role(auth.uid(), 'admin'::app_role));

-- Client users can view their etapes_client configuration
CREATE POLICY "Clients can view their etapes_client"
ON public.etapes_client
FOR SELECT
USING (client_id = get_user_client_id());