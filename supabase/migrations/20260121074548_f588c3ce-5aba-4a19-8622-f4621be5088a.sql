-- Capacités vision (BlackLLaVa) pour agents
ALTER TABLE agents ADD COLUMN IF NOT EXISTS vision_enabled BOOLEAN DEFAULT false;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS vision_model TEXT DEFAULT 'blackllava:latest';
ALTER TABLE agents ADD COLUMN IF NOT EXISTS vision_instructions TEXT;

-- Capacités génération d'images (ComfyUI) pour agents
ALTER TABLE agents ADD COLUMN IF NOT EXISTS image_generation_enabled BOOLEAN DEFAULT false;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS comfyui_workflows TEXT[] DEFAULT ARRAY['txt2img'];
ALTER TABLE agents ADD COLUMN IF NOT EXISTS default_image_style TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS image_quality_preset TEXT DEFAULT 'balanced';

-- Validation humaine pour agents
ALTER TABLE agents ADD COLUMN IF NOT EXISTS requires_human_validation BOOLEAN DEFAULT false;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS validation_types TEXT[] DEFAULT ARRAY[]::TEXT[];

-- Répliquer pour agent_deployments
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS vision_enabled BOOLEAN DEFAULT false;
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS vision_model TEXT;
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS vision_instructions TEXT;
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS image_generation_enabled BOOLEAN DEFAULT false;
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS comfyui_workflows TEXT[];
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS default_image_style TEXT;
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS image_quality_preset TEXT DEFAULT 'balanced';
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS requires_human_validation BOOLEAN DEFAULT false;
ALTER TABLE agent_deployments ADD COLUMN IF NOT EXISTS validation_types TEXT[];

-- Table pour les images générées avec validation humaine
CREATE TABLE IF NOT EXISTS generated_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id UUID REFERENCES agent_operations(id) ON DELETE SET NULL,
  agent_id UUID REFERENCES agents(id) ON DELETE SET NULL,
  client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
  crew_id UUID REFERENCES crews(id) ON DELETE SET NULL,
  
  -- Requête de génération
  prompt TEXT NOT NULL,
  negative_prompt TEXT,
  workflow_name TEXT DEFAULT 'txt2img',
  generation_params JSONB DEFAULT '{}',
  
  -- Résultat
  image_url TEXT,
  storage_path TEXT,
  thumbnail_url TEXT,
  seed BIGINT,
  generation_time_ms INTEGER,
  width INTEGER,
  height INTEGER,
  
  -- Validation humaine
  status TEXT DEFAULT 'pending' CHECK (status IN ('generating', 'pending', 'approved', 'rejected', 'revision_requested')),
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  rejection_reason TEXT,
  revision_notes TEXT,
  revision_count INTEGER DEFAULT 0,
  
  -- Métadonnées
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Index pour performance
CREATE INDEX IF NOT EXISTS idx_generated_images_status ON generated_images(status);
CREATE INDEX IF NOT EXISTS idx_generated_images_agent ON generated_images(agent_id);
CREATE INDEX IF NOT EXISTS idx_generated_images_client ON generated_images(client_id);
CREATE INDEX IF NOT EXISTS idx_generated_images_created ON generated_images(created_at DESC);

-- RLS
ALTER TABLE generated_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access to generated_images" 
ON generated_images FOR ALL 
USING (true);

-- Trigger pour updated_at
CREATE OR REPLACE FUNCTION update_generated_images_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_generated_images_updated_at ON generated_images;
CREATE TRIGGER trigger_generated_images_updated_at
  BEFORE UPDATE ON generated_images
  FOR EACH ROW
  EXECUTE FUNCTION update_generated_images_updated_at();