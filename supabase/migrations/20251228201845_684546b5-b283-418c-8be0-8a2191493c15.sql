-- Create rate_limits table for tracking API rate limiting by IP
CREATE TABLE public.rate_limits (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  ip_address TEXT NOT NULL,
  function_name TEXT NOT NULL,
  attempted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index for faster lookups
CREATE INDEX idx_rate_limits_lookup ON public.rate_limits (ip_address, function_name, attempted_at);

-- Enable Row Level Security
ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Create policy for service role to manage rate limits
CREATE POLICY "Service role can manage rate limits"
ON public.rate_limits
FOR ALL
USING (true)
WITH CHECK (true);

-- Create function to check rate limit
CREATE OR REPLACE FUNCTION public.check_rate_limit(
  check_ip TEXT,
  check_function TEXT,
  max_requests INTEGER,
  window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*) >= max_requests
  FROM public.rate_limits
  WHERE ip_address = check_ip
    AND function_name = check_function
    AND attempted_at > now() - (window_seconds || ' seconds')::interval
$$;

-- Create function to cleanup old rate limit entries
CREATE OR REPLACE FUNCTION public.cleanup_old_rate_limits()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM public.rate_limits
  WHERE attempted_at < now() - interval '1 hour'
$$;