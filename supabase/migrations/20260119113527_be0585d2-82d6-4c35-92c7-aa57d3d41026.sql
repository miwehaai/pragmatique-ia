-- =====================================================
-- AGENTS IA DE NIVEAU PROFESSIONNEL
-- Multimodalité, questionnement intelligent, outputs structurés
-- =====================================================

-- 1. ENUM pour les types de capacités multimodales
DO $$ BEGIN
  CREATE TYPE public.agent_modality AS ENUM (
    'text',
    'image_input',
    'image_generation',
    'document_analysis',
    'audio_input',
    'audio_output'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. ENUM pour les types de questions guidées
DO $$ BEGIN
  CREATE TYPE public.question_type AS ENUM (
    'text',
    'choice',
    'file_request',
    'confirmation',
    'rating'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 3. Ajouter les capacités avancées à la table agents
ALTER TABLE public.agents 
  ADD COLUMN IF NOT EXISTS modalities text[] DEFAULT ARRAY['text']::text[],
  ADD COLUMN IF NOT EXISTS can_request_files boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS can_generate_images boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS output_format text DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS quality_standards jsonb DEFAULT '{"professional_level": true, "production_ready": true, "requires_approval": false}'::jsonb,
  ADD COLUMN IF NOT EXISTS expertise_level text DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS autonomous_actions text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS required_context text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS deliverable_types text[] DEFAULT ARRAY['text']::text[];

-- 4. Ajouter les mêmes colonnes à agent_deployments
ALTER TABLE public.agent_deployments
  ADD COLUMN IF NOT EXISTS modalities text[] DEFAULT ARRAY['text']::text[],
  ADD COLUMN IF NOT EXISTS can_request_files boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS can_generate_images boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS output_format text DEFAULT 'text',
  ADD COLUMN IF NOT EXISTS quality_standards jsonb DEFAULT '{"professional_level": true, "production_ready": true, "requires_approval": false}'::jsonb,
  ADD COLUMN IF NOT EXISTS expertise_level text DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS autonomous_actions text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS required_context text[] DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS deliverable_types text[] DEFAULT ARRAY['text']::text[];

-- 5. Table pour les pièces jointes de conversation (fichiers clients)
CREATE TABLE IF NOT EXISTS public.conversation_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid REFERENCES public.agent_operations(id) ON DELETE CASCADE,
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE,
  crew_id uuid REFERENCES public.crews(id) ON DELETE SET NULL,
  agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  file_name text NOT NULL,
  file_type text NOT NULL,
  file_size bigint NOT NULL,
  storage_path text NOT NULL,
  mime_type text,
  metadata jsonb DEFAULT '{}'::jsonb,
  extracted_text text,
  analysis_result jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 6. Table pour les questions guidées posées par l'agent
CREATE TABLE IF NOT EXISTS public.agent_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES public.agents(id) ON DELETE CASCADE,
  operation_id uuid REFERENCES public.agent_operations(id) ON DELETE CASCADE,
  question_text text NOT NULL,
  question_type text DEFAULT 'text',
  options jsonb,
  required boolean DEFAULT true,
  context_key text,
  response_text text,
  response_file_id uuid REFERENCES public.conversation_attachments(id),
  answered_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- 7. Table pour les livrables produits par les agents
CREATE TABLE IF NOT EXISTS public.agent_deliverables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id uuid REFERENCES public.agent_operations(id) ON DELETE CASCADE,
  agent_id uuid REFERENCES public.agents(id) ON DELETE SET NULL,
  crew_id uuid REFERENCES public.crews(id) ON DELETE SET NULL,
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE,
  deliverable_type text NOT NULL,
  title text NOT NULL,
  content text,
  content_json jsonb,
  storage_path text,
  file_name text,
  mime_type text,
  quality_score numeric(3,2),
  is_approved boolean DEFAULT false,
  approved_by uuid,
  approved_at timestamptz,
  revision_count integer DEFAULT 0,
  parent_deliverable_id uuid REFERENCES public.agent_deliverables(id),
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- 8. Table pour les templates de questions (pour agents spécialisés)
CREATE TABLE IF NOT EXISTS public.agent_question_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES public.agents(id) ON DELETE CASCADE,
  category text NOT NULL,
  trigger_context text,
  question_text text NOT NULL,
  question_type text DEFAULT 'text',
  options jsonb,
  required boolean DEFAULT true,
  ordre integer DEFAULT 0,
  actif boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- 9. RLS pour conversation_attachments
ALTER TABLE public.conversation_attachments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all attachments"
  ON public.conversation_attachments FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Clients can view their own attachments"
  ON public.conversation_attachments FOR SELECT
  USING (client_id IN (
    SELECT uc.client_id FROM utilisateurs_client uc WHERE uc.user_id = auth.uid()
  ));

CREATE POLICY "Clients can insert their own attachments"
  ON public.conversation_attachments FOR INSERT
  WITH CHECK (client_id IN (
    SELECT uc.client_id FROM utilisateurs_client uc WHERE uc.user_id = auth.uid()
  ));

-- 10. RLS pour agent_questions
ALTER TABLE public.agent_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all questions"
  ON public.agent_questions FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Clients can view questions from their operations"
  ON public.agent_questions FOR SELECT
  USING (operation_id IN (
    SELECT ao.id FROM agent_operations ao 
    WHERE ao.client_id IN (
      SELECT uc.client_id FROM utilisateurs_client uc WHERE uc.user_id = auth.uid()
    )
  ));

-- 11. RLS pour agent_deliverables
ALTER TABLE public.agent_deliverables ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage all deliverables"
  ON public.agent_deliverables FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Clients can view their own deliverables"
  ON public.agent_deliverables FOR SELECT
  USING (client_id IN (
    SELECT uc.client_id FROM utilisateurs_client uc WHERE uc.user_id = auth.uid()
  ));

-- 12. RLS pour agent_question_templates
ALTER TABLE public.agent_question_templates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage question templates"
  ON public.agent_question_templates FOR ALL
  USING (EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'));

CREATE POLICY "Everyone can view active templates"
  ON public.agent_question_templates FOR SELECT
  USING (actif = true);

-- 13. Index pour les performances
CREATE INDEX IF NOT EXISTS idx_conversation_attachments_client ON public.conversation_attachments(client_id);
CREATE INDEX IF NOT EXISTS idx_conversation_attachments_crew ON public.conversation_attachments(crew_id);
CREATE INDEX IF NOT EXISTS idx_agent_questions_operation ON public.agent_questions(operation_id);
CREATE INDEX IF NOT EXISTS idx_agent_deliverables_client ON public.agent_deliverables(client_id);
CREATE INDEX IF NOT EXISTS idx_agent_deliverables_operation ON public.agent_deliverables(operation_id);

-- 14. Trigger updated_at
CREATE TRIGGER update_conversation_attachments_updated_at
  BEFORE UPDATE ON public.conversation_attachments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_agent_deliverables_updated_at
  BEFORE UPDATE ON public.agent_deliverables
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- 15. Mettre à jour les agents existants avec des capacités par défaut selon leur catégorie
UPDATE public.agents SET
  modalities = CASE 
    WHEN categorie = 'marketing' THEN ARRAY['text', 'image_input', 'image_generation']
    WHEN categorie = 'analyste' THEN ARRAY['text', 'document_analysis']
    WHEN categorie = 'support' THEN ARRAY['text', 'image_input']
    ELSE ARRAY['text']
  END,
  can_request_files = CASE 
    WHEN categorie IN ('analyste', 'finance', 'rh') THEN true
    ELSE false
  END,
  can_generate_images = CASE 
    WHEN categorie = 'marketing' THEN true
    ELSE false
  END,
  expertise_level = 'professional'
WHERE expertise_level IS NULL OR expertise_level = 'standard';

-- 16. Créer un bucket storage pour les fichiers de conversation
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'conversation-files',
  'conversation-files',
  false,
  20971520, -- 20MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'text/plain', 'text/csv']
) ON CONFLICT (id) DO NOTHING;

-- 17. Policies pour le storage bucket
CREATE POLICY "Admins can access all conversation files"
  ON storage.objects FOR ALL
  USING (bucket_id = 'conversation-files' AND EXISTS (
    SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin'
  ));

CREATE POLICY "Clients can upload to their folder"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'conversation-files' AND
    (storage.foldername(name))[1] IN (
      SELECT uc.client_id::text FROM utilisateurs_client uc WHERE uc.user_id = auth.uid()
    )
  );

CREATE POLICY "Clients can view their files"
  ON storage.objects FOR SELECT
  USING (
    bucket_id = 'conversation-files' AND
    (storage.foldername(name))[1] IN (
      SELECT uc.client_id::text FROM utilisateurs_client uc WHERE uc.user_id = auth.uid()
    )
  );