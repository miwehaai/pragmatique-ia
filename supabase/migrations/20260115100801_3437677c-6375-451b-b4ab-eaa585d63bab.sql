-- Remove the overly permissive "Anyone can view signature request by token" policy
-- This was the critical security issue exposing personal data
DROP POLICY IF EXISTS "Anyone can view signature request by token" ON public.demandes_signature;

-- Add comments to explain intentional permissive policies for the linter
-- These are PUBLIC endpoints that need to accept anonymous submissions

-- demandes_inscription: Public contact/eligibility form - users must be able to submit without auth
COMMENT ON POLICY "Anyone can create demande inscription" ON public.demandes_inscription IS 
  'Intentionally permissive: Public forms must accept submissions from unauthenticated visitors. Protected by rate limiting and hCaptcha in the frontend/edge function.';

-- leads: Same as above - public lead generation forms
COMMENT ON POLICY "Anyone can insert leads" ON public.leads IS 
  'Intentionally permissive: Lead forms must accept submissions from unauthenticated visitors. Protected by rate limiting and hCaptcha in the edge function.';

-- audit_signatures: Service role only (edge functions)
COMMENT ON POLICY "Service role can insert audit logs" ON public.audit_signatures IS 
  'Intentionally permissive for service role: Edge functions create audit logs during signature verification. Service role is only accessible server-side.';

-- login_attempts: Rate limiting table managed by edge functions
COMMENT ON POLICY "Service role can manage login attempts" ON public.login_attempts IS 
  'Intentionally permissive for service role: Login attempt tracking is managed server-side by edge functions for rate limiting. Not accessible from client.';

-- badges: Public reference data - no security concern
COMMENT ON POLICY "Badges are viewable by everyone" ON public.badges IS 
  'Intentionally public: Badge definitions are reference data with no sensitive information. Users need to see available badges to understand the gamification system.';