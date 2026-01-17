-- Create server_control table for OVH instance auto ON/OFF management
CREATE TABLE public.server_control (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auto_enabled BOOLEAN NOT NULL DEFAULT true,
  idle_minutes INTEGER NOT NULL DEFAULT 15,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  starting BOOLEAN NOT NULL DEFAULT false,
  starting_until TIMESTAMPTZ,
  last_known_status TEXT NOT NULL DEFAULT 'unknown',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.server_control ENABLE ROW LEVEL SECURITY;

-- Only admins can read server_control
CREATE POLICY "Admins can read server_control"
ON public.server_control
FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Only admins can update server_control
CREATE POLICY "Admins can update server_control"
ON public.server_control
FOR UPDATE
USING (
  EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  )
);

-- Create trigger for updated_at
CREATE TRIGGER update_server_control_updated_at
BEFORE UPDATE ON public.server_control
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default configuration (single row)
INSERT INTO public.server_control (auto_enabled, idle_minutes, last_known_status)
VALUES (true, 15, 'unknown');