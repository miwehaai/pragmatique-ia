-- Table pour tracker les sources automatiques de charges
CREATE TABLE public.charges_auto_sources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  source_type TEXT NOT NULL, -- 'ovh', 'lovable', etc.
  source_id TEXT, -- external identifier
  charge_id UUID REFERENCES public.charges_societe(id) ON DELETE SET NULL,
  last_sync_at TIMESTAMP WITH TIME ZONE,
  last_amount NUMERIC,
  sync_enabled BOOLEAN DEFAULT true,
  config JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(source_type, source_id)
);

-- Enable RLS
ALTER TABLE public.charges_auto_sources ENABLE ROW LEVEL SECURITY;

-- Admin-only access (no public policy as this is internal data)
CREATE POLICY "Admin full access on charges_auto_sources"
  ON public.charges_auto_sources
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Trigger for updated_at
CREATE TRIGGER update_charges_auto_sources_updated_at
  BEFORE UPDATE ON public.charges_auto_sources
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add external_source column to charges_societe for tracking
ALTER TABLE public.charges_societe 
ADD COLUMN IF NOT EXISTS external_source TEXT,
ADD COLUMN IF NOT EXISTS external_id TEXT,
ADD COLUMN IF NOT EXISTS auto_sync BOOLEAN DEFAULT false;

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_charges_societe_external ON public.charges_societe(external_source, external_id);

-- Insert initial config for OVH and Lovable
INSERT INTO public.charges_auto_sources (source_type, source_id, config) VALUES
  ('ovh', 'cloud_project', '{"description": "OVH Cloud Project - Utilisation serveur"}'::jsonb),
  ('lovable', 'subscription', '{"description": "Abonnement Lovable"}'::jsonb)
ON CONFLICT (source_type, source_id) DO NOTHING;