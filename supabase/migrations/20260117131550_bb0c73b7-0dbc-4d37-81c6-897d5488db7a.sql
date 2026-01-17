-- Add kill switch columns to licences table
ALTER TABLE public.licences 
ADD COLUMN IF NOT EXISTS bloque_admin BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS motif_suspension TEXT,
ADD COLUMN IF NOT EXISTS date_suspension TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS suspendu_par UUID,
ADD COLUMN IF NOT EXISTS grace_period_fin TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS avertissement_envoye BOOLEAN DEFAULT FALSE;

-- Create session_tokens table for short-lived tokens
CREATE TABLE IF NOT EXISTS public.session_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  user_id UUID,
  api_key_id UUID REFERENCES public.cles_api(id) ON DELETE CASCADE,
  token TEXT UNIQUE NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  last_activity_at TIMESTAMPTZ DEFAULT now(),
  revoked BOOLEAN DEFAULT FALSE,
  revoked_reason TEXT,
  ip_address TEXT,
  user_agent TEXT,
  scope TEXT DEFAULT 'full'
);

-- Indexes for fast lookups
CREATE INDEX IF NOT EXISTS idx_session_tokens_token ON public.session_tokens(token);
CREATE INDEX IF NOT EXISTS idx_session_tokens_expires ON public.session_tokens(expires_at);
CREATE INDEX IF NOT EXISTS idx_session_tokens_client ON public.session_tokens(client_id);

-- Create historique_licences for audit trail
CREATE TABLE IF NOT EXISTS public.historique_licences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  licence_id UUID REFERENCES public.licences(id) ON DELETE CASCADE NOT NULL,
  action TEXT NOT NULL,
  motif TEXT,
  effectue_par UUID,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.session_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.historique_licences ENABLE ROW LEVEL SECURITY;

-- RLS policies for session_tokens (admin only for now)
CREATE POLICY "Admins can manage session tokens"
ON public.session_tokens
FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Clients can view their own session tokens
CREATE POLICY "Clients can view own session tokens"
ON public.session_tokens
FOR SELECT
USING (client_id = public.get_user_client_id());

-- RLS policies for historique_licences (admin only)
CREATE POLICY "Admins can manage licence history"
ON public.historique_licences
FOR ALL
USING (
  EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Function to check client licence status
CREATE OR REPLACE FUNCTION public.check_client_licence(p_client_id UUID)
RETURNS TABLE(
  valid BOOLEAN,
  error_message TEXT,
  error_code TEXT,
  grace_period_ends TIMESTAMPTZ,
  licence_expires_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_licence RECORD;
BEGIN
  -- Get active licence
  SELECT l.id, l.actif, l.date_fin, l.bloque_admin, l.motif_suspension, l.grace_period_fin
  INTO v_licence
  FROM public.licences l
  WHERE l.client_id = p_client_id AND l.actif = true
  ORDER BY l.date_fin DESC NULLS LAST
  LIMIT 1;

  -- No licence found
  IF v_licence IS NULL THEN
    RETURN QUERY SELECT false, 'No active licence'::TEXT, 'NO_LICENCE'::TEXT, NULL::TIMESTAMPTZ, NULL::TIMESTAMPTZ;
    RETURN;
  END IF;

  -- Check admin suspension (kill switch)
  IF v_licence.bloque_admin THEN
    -- Check grace period
    IF v_licence.grace_period_fin IS NOT NULL AND v_licence.grace_period_fin > NOW() THEN
      RETURN QUERY SELECT true, ('Service will be suspended on ' || v_licence.grace_period_fin::TEXT)::TEXT, NULL::TEXT, v_licence.grace_period_fin, v_licence.date_fin;
      RETURN;
    END IF;
    RETURN QUERY SELECT false, COALESCE(v_licence.motif_suspension, 'Licence suspended')::TEXT, 'LICENCE_SUSPENDED'::TEXT, v_licence.grace_period_fin, v_licence.date_fin;
    RETURN;
  END IF;

  -- Check expiration
  IF v_licence.date_fin IS NOT NULL AND v_licence.date_fin < NOW() THEN
    RETURN QUERY SELECT false, 'Licence expired'::TEXT, 'LICENCE_EXPIRED'::TEXT, NULL::TIMESTAMPTZ, v_licence.date_fin;
    RETURN;
  END IF;

  -- All good
  RETURN QUERY SELECT true, NULL::TEXT, NULL::TEXT, NULL::TIMESTAMPTZ, v_licence.date_fin;
END;
$$;

-- Function to validate session token
CREATE OR REPLACE FUNCTION public.validate_session_token(p_token TEXT)
RETURNS TABLE(
  valid BOOLEAN,
  client_id UUID,
  user_id UUID,
  scope TEXT,
  error_code TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_token RECORD;
BEGIN
  SELECT st.* INTO v_token
  FROM public.session_tokens st
  WHERE st.token = p_token;

  IF v_token IS NULL THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::TEXT, 'TOKEN_NOT_FOUND'::TEXT;
    RETURN;
  END IF;

  IF v_token.revoked THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::TEXT, 'TOKEN_REVOKED'::TEXT;
    RETURN;
  END IF;

  IF v_token.expires_at < NOW() THEN
    RETURN QUERY SELECT false, NULL::UUID, NULL::UUID, NULL::TEXT, 'TOKEN_EXPIRED'::TEXT;
    RETURN;
  END IF;

  -- Update last activity
  UPDATE public.session_tokens SET last_activity_at = NOW() WHERE id = v_token.id;

  RETURN QUERY SELECT true, v_token.client_id, v_token.user_id, v_token.scope, NULL::TEXT;
END;
$$;

-- Function to cleanup expired tokens (can be called periodically)
CREATE OR REPLACE FUNCTION public.cleanup_expired_session_tokens()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM public.session_tokens 
  WHERE expires_at < NOW() - INTERVAL '1 day'
  OR (revoked = true AND created_at < NOW() - INTERVAL '7 days');
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$;