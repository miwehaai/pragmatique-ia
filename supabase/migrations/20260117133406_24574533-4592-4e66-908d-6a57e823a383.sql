-- Add new columns to cles_api for auto-renewal functionality
ALTER TABLE public.cles_api 
ADD COLUMN IF NOT EXISTS auto_renew BOOLEAN DEFAULT true,
ADD COLUMN IF NOT EXISTS auto_renew_days INTEGER DEFAULT 30,
ADD COLUMN IF NOT EXISTS notification_sent_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS requires_admin_approval BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS renewal_pending BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS renewal_requested_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS renewed_by UUID,
ADD COLUMN IF NOT EXISTS renewed_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS original_key_id UUID REFERENCES public.cles_api(id);

-- Create historique_renouvellements_api table
CREATE TABLE IF NOT EXISTS public.historique_renouvellements_api (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cle_api_id UUID REFERENCES public.cles_api(id) NOT NULL,
  client_id UUID REFERENCES public.clients(id) NOT NULL,
  ancienne_expiration TIMESTAMPTZ NOT NULL,
  nouvelle_expiration TIMESTAMPTZ NOT NULL,
  type_renouvellement TEXT NOT NULL CHECK (type_renouvellement IN ('automatique', 'admin_approuve', 'manuel')),
  approuve_par UUID,
  notification_envoyee BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS on the new table
ALTER TABLE public.historique_renouvellements_api ENABLE ROW LEVEL SECURITY;

-- Create policy for admin access
CREATE POLICY "Admins can view all renewal history"
  ON public.historique_renouvellements_api
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.user_roles 
      WHERE user_id = auth.uid() 
      AND role = 'admin'
    )
  );

CREATE POLICY "Admins can insert renewal history"
  ON public.historique_renouvellements_api
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.user_roles 
      WHERE user_id = auth.uid() 
      AND role = 'admin'
    )
  );

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_cles_api_auto_renew ON public.cles_api(auto_renew, date_expiration) WHERE auto_renew = true AND statut = 'active';
CREATE INDEX IF NOT EXISTS idx_cles_api_renewal_pending ON public.cles_api(renewal_pending) WHERE renewal_pending = true;
CREATE INDEX IF NOT EXISTS idx_historique_renouvellements_client ON public.historique_renouvellements_api(client_id);
CREATE INDEX IF NOT EXISTS idx_historique_renouvellements_cle ON public.historique_renouvellements_api(cle_api_id);

-- Function to renew an API key
CREATE OR REPLACE FUNCTION public.renew_api_key(
  p_key_id UUID,
  p_renewal_type TEXT,
  p_approved_by UUID DEFAULT NULL
)
RETURNS TABLE(
  success BOOLEAN,
  new_expiration TIMESTAMPTZ,
  new_key TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_key RECORD;
  v_new_expiration TIMESTAMPTZ;
  v_new_key TEXT;
BEGIN
  -- Get current key info
  SELECT * INTO v_key FROM cles_api WHERE id = p_key_id;
  
  IF v_key IS NULL THEN
    RETURN QUERY SELECT false, NULL::TIMESTAMPTZ, NULL::TEXT;
    RETURN;
  END IF;
  
  -- Calculate new expiration (1 year from current expiration or now, whichever is later)
  v_new_expiration := GREATEST(v_key.date_expiration, NOW()) + INTERVAL '1 year';
  
  -- Generate new key if needed (optional - keep same key, just extend)
  v_new_key := v_key.cle;
  
  -- Update the key
  UPDATE cles_api SET
    date_expiration = v_new_expiration,
    renewed_at = NOW(),
    renewed_by = p_approved_by,
    renewal_pending = false,
    renewal_requested_at = NULL,
    statut = 'active',
    updated_at = NOW()
  WHERE id = p_key_id;
  
  -- Record in history
  INSERT INTO historique_renouvellements_api (
    cle_api_id,
    client_id,
    ancienne_expiration,
    nouvelle_expiration,
    type_renouvellement,
    approuve_par,
    notification_envoyee
  ) VALUES (
    p_key_id,
    v_key.client_id,
    v_key.date_expiration,
    v_new_expiration,
    p_renewal_type,
    p_approved_by,
    true
  );
  
  RETURN QUERY SELECT true, v_new_expiration, v_new_key;
END;
$$;

-- Function to mark key as pending renewal
CREATE OR REPLACE FUNCTION public.mark_key_pending_renewal(p_key_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  UPDATE cles_api SET
    renewal_pending = true,
    renewal_requested_at = NOW(),
    updated_at = NOW()
  WHERE id = p_key_id;
  
  RETURN FOUND;
END;
$$;