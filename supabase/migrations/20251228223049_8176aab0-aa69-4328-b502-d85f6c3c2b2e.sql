-- Fix rate_limits RLS policy to prevent public access
-- Drop the existing overly permissive policy
DROP POLICY IF EXISTS "Service role can manage rate limits" ON public.rate_limits;

-- Create a restrictive policy that denies all access via anon key
-- Service role bypasses RLS automatically, so this effectively makes the table service-role only
CREATE POLICY "Deny all public access to rate limits"
ON public.rate_limits
FOR ALL
USING (false)
WITH CHECK (false);