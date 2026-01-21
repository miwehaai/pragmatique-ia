
-- =============================================================================
-- COPILOTE + SPÉCIALISTES ARCHITECTURE
-- =============================================================================

-- 1. STORAGE BUCKETS
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES 
  ('ai_images', 'ai_images', false, 52428800, ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']),
  ('ai_docs', 'ai_docs', false, 52428800, ARRAY['application/pdf', 'image/png', 'image/jpeg', 'image/webp', 'text/plain', 'application/json'])
ON CONFLICT (id) DO NOTHING;

-- Storage policies for ai_images
CREATE POLICY "Authenticated users can upload ai_images" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'ai_images');

CREATE POLICY "Authenticated users can view own ai_images" ON storage.objects
FOR SELECT TO authenticated USING (bucket_id = 'ai_images');

CREATE POLICY "Service role full access ai_images" ON storage.objects
FOR ALL USING (bucket_id = 'ai_images' AND auth.role() = 'service_role');

-- Storage policies for ai_docs
CREATE POLICY "Authenticated users can upload ai_docs" ON storage.objects
FOR INSERT TO authenticated WITH CHECK (bucket_id = 'ai_docs');

CREATE POLICY "Authenticated users can view own ai_docs" ON storage.objects
FOR SELECT TO authenticated USING (bucket_id = 'ai_docs');

CREATE POLICY "Service role full access ai_docs" ON storage.objects
FOR ALL USING (bucket_id = 'ai_docs' AND auth.role() = 'service_role');

-- 2. CONVERSATIONS TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.copilot_conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID REFERENCES auth.users(id),
  client_id UUID REFERENCES public.clients(id),
  source TEXT NOT NULL DEFAULT 'app' CHECK (source IN ('app', 'whatsapp', 'api')),
  external_id TEXT, -- WhatsApp phone number or external identifier
  title TEXT,
  is_active BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Index for WhatsApp lookups
CREATE INDEX IF NOT EXISTS idx_copilot_conversations_external ON copilot_conversations(source, external_id) WHERE external_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_copilot_conversations_user ON copilot_conversations(created_by);

-- RLS
ALTER TABLE copilot_conversations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own conversations" ON copilot_conversations
FOR SELECT USING (auth.uid() = created_by);

CREATE POLICY "Users can create conversations" ON copilot_conversations
FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update their own conversations" ON copilot_conversations
FOR UPDATE USING (auth.uid() = created_by);

CREATE POLICY "Admins full access to conversations" ON copilot_conversations
FOR ALL USING (
  EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- 3. MESSAGES TABLE
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.copilot_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID NOT NULL REFERENCES public.copilot_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system', 'tool')),
  content TEXT NOT NULL,
  tool_name TEXT, -- If role='tool', which tool was called
  tool_args JSONB, -- Arguments passed to tool
  tool_result JSONB, -- Result from tool
  attachments JSONB DEFAULT '[]', -- [{name, type, size, path, bucket}]
  metadata JSONB DEFAULT '{}',
  tokens_used INTEGER,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_copilot_messages_conversation ON copilot_messages(conversation_id, created_at);

-- RLS
ALTER TABLE copilot_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view messages in their conversations" ON copilot_messages
FOR SELECT USING (
  EXISTS (SELECT 1 FROM copilot_conversations WHERE id = conversation_id AND created_by = auth.uid())
);

CREATE POLICY "Users can create messages in their conversations" ON copilot_messages
FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM copilot_conversations WHERE id = conversation_id AND created_by = auth.uid())
);

CREATE POLICY "Admins full access to messages" ON copilot_messages
FOR ALL USING (
  EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- 4. AI ARTIFACTS TABLE (Universal queue for validation)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.ai_artifacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id UUID REFERENCES public.copilot_conversations(id),
  message_id UUID REFERENCES public.copilot_messages(id),
  created_by UUID REFERENCES auth.users(id),
  client_id UUID REFERENCES public.clients(id),
  
  -- Type and status
  artifact_type TEXT NOT NULL CHECK (artifact_type IN ('image_generated', 'image_analysis', 'pdf_analysis', 'text_content', 'document')),
  status TEXT NOT NULL DEFAULT 'processing' CHECK (status IN ('processing', 'ready_for_review', 'approved', 'rejected', 'published', 'failed')),
  
  -- Content
  title TEXT,
  description TEXT,
  
  -- Input file (for analysis)
  input_bucket TEXT,
  input_path TEXT,
  
  -- Output file (for generation)
  output_bucket TEXT,
  output_path TEXT,
  
  -- Preview
  preview_url TEXT,
  thumbnail_url TEXT,
  
  -- Payload (analysis results, generation params, etc.)
  payload JSONB DEFAULT '{}',
  
  -- Generation specific
  prompt TEXT,
  negative_prompt TEXT,
  generation_params JSONB DEFAULT '{}',
  generation_time_ms INTEGER,
  
  -- Review
  reviewed_by UUID REFERENCES auth.users(id),
  reviewed_at TIMESTAMPTZ,
  review_decision TEXT CHECK (review_decision IN ('approved', 'rejected', 'revision_requested')),
  review_comment TEXT,
  revision_count INTEGER DEFAULT 0,
  
  -- Timestamps
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_artifacts_status ON ai_artifacts(status);
CREATE INDEX IF NOT EXISTS idx_ai_artifacts_user ON ai_artifacts(created_by);
CREATE INDEX IF NOT EXISTS idx_ai_artifacts_conversation ON ai_artifacts(conversation_id);
CREATE INDEX IF NOT EXISTS idx_ai_artifacts_review ON ai_artifacts(status) WHERE status = 'ready_for_review';

-- RLS
ALTER TABLE ai_artifacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own artifacts" ON ai_artifacts
FOR SELECT USING (auth.uid() = created_by);

CREATE POLICY "Users can create artifacts" ON ai_artifacts
FOR INSERT WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Admins full access to artifacts" ON ai_artifacts
FOR ALL USING (
  EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- 5. AI REVIEWS TABLE (Audit trail)
-- =============================================================================
CREATE TABLE IF NOT EXISTS public.ai_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  artifact_id UUID NOT NULL REFERENCES public.ai_artifacts(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES auth.users(id),
  decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected', 'revision_requested')),
  comment TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ai_reviews_artifact ON ai_reviews(artifact_id);

-- RLS
ALTER TABLE ai_reviews ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view reviews on their artifacts" ON ai_reviews
FOR SELECT USING (
  EXISTS (SELECT 1 FROM ai_artifacts WHERE id = artifact_id AND created_by = auth.uid())
);

CREATE POLICY "Admins full access to reviews" ON ai_reviews
FOR ALL USING (
  EXISTS (SELECT 1 FROM user_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- 6. TRIGGERS
-- =============================================================================
CREATE OR REPLACE FUNCTION update_ai_artifacts_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_ai_artifacts_updated_at ON ai_artifacts;
CREATE TRIGGER trigger_update_ai_artifacts_updated_at
BEFORE UPDATE ON ai_artifacts
FOR EACH ROW EXECUTE FUNCTION update_ai_artifacts_updated_at();

CREATE OR REPLACE FUNCTION update_copilot_conversations_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_copilot_conversations_updated_at ON copilot_conversations;
CREATE TRIGGER trigger_update_copilot_conversations_updated_at
BEFORE UPDATE ON copilot_conversations
FOR EACH ROW EXECUTE FUNCTION update_copilot_conversations_updated_at();

-- 7. HELPER FUNCTIONS
-- =============================================================================
CREATE OR REPLACE FUNCTION get_or_create_whatsapp_conversation(
  p_phone TEXT,
  p_user_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_conversation_id UUID;
BEGIN
  -- Try to find existing conversation
  SELECT id INTO v_conversation_id
  FROM copilot_conversations
  WHERE source = 'whatsapp' AND external_id = p_phone AND is_active = true
  ORDER BY created_at DESC
  LIMIT 1;
  
  -- Create new if not found
  IF v_conversation_id IS NULL THEN
    INSERT INTO copilot_conversations (source, external_id, created_by, title)
    VALUES ('whatsapp', p_phone, p_user_id, 'WhatsApp: ' || p_phone)
    RETURNING id INTO v_conversation_id;
  END IF;
  
  RETURN v_conversation_id;
END;
$$;

-- Enable realtime for artifacts (for live validation updates)
ALTER PUBLICATION supabase_realtime ADD TABLE ai_artifacts;
