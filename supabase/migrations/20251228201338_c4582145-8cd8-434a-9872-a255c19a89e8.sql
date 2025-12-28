-- Create table to track login attempts
CREATE TABLE public.login_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT NOT NULL,
    ip_address TEXT,
    attempted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    success BOOLEAN NOT NULL DEFAULT false
);

-- Create index for faster lookups
CREATE INDEX idx_login_attempts_email_time ON public.login_attempts(email, attempted_at DESC);

-- Enable RLS
ALTER TABLE public.login_attempts ENABLE ROW LEVEL SECURITY;

-- Only allow edge functions (service role) to insert/read
CREATE POLICY "Service role can manage login attempts"
ON public.login_attempts
FOR ALL
TO service_role
USING (true)
WITH CHECK (true);

-- Function to check if login is blocked (more than 5 failed attempts in last 15 minutes)
CREATE OR REPLACE FUNCTION public.is_login_blocked(check_email TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*) >= 5
  FROM public.login_attempts
  WHERE email = lower(check_email)
    AND success = false
    AND attempted_at > now() - interval '15 minutes'
$$;

-- Function to get remaining lockout time in seconds
CREATE OR REPLACE FUNCTION public.get_lockout_remaining(check_email TEXT)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    GREATEST(
      0,
      EXTRACT(EPOCH FROM (
        (SELECT MAX(attempted_at) + interval '15 minutes' 
         FROM public.login_attempts 
         WHERE email = lower(check_email) 
           AND success = false 
           AND attempted_at > now() - interval '15 minutes')
        - now()
      ))::INTEGER
    ),
    0
  )
$$;

-- Cleanup old attempts (older than 24 hours)
CREATE OR REPLACE FUNCTION public.cleanup_old_login_attempts()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.login_attempts
  WHERE attempted_at < now() - interval '24 hours'
$$;