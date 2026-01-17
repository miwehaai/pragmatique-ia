-- Ajouter une colonne de blocage admin sur cles_api
ALTER TABLE public.cles_api 
ADD COLUMN IF NOT EXISTS bloque_admin boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS motif_blocage text,
ADD COLUMN IF NOT EXISTS date_blocage timestamp with time zone,
ADD COLUMN IF NOT EXISTS bloque_par uuid REFERENCES auth.users(id);

-- Index pour les requêtes de validation
CREATE INDEX IF NOT EXISTS idx_cles_api_bloque_admin ON public.cles_api(bloque_admin) WHERE bloque_admin = true;

-- Créer une table d'historique des blocages pour audit
CREATE TABLE IF NOT EXISTS public.historique_blocages_api (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cle_api_id uuid REFERENCES public.cles_api(id) ON DELETE CASCADE NOT NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  action text NOT NULL CHECK (action IN ('blocage', 'deblocage')),
  motif text,
  effectue_par uuid REFERENCES auth.users(id),
  created_at timestamp with time zone DEFAULT now()
);

-- RLS pour historique_blocages_api (admin only)
ALTER TABLE public.historique_blocages_api ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage blocage history"
ON public.historique_blocages_api
FOR ALL
TO authenticated
USING (public.has_role(auth.uid(), 'admin'))
WITH CHECK (public.has_role(auth.uid(), 'admin'));