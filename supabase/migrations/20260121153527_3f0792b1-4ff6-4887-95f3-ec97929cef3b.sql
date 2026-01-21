-- =============================================
-- KPI IA & Rentabilité - Tables et Sécurité
-- =============================================

-- 1) Table kpi_definitions: Configuration des KPI par organisation
CREATE TABLE IF NOT EXISTS public.kpi_definitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  label TEXT NOT NULL,
  description TEXT,
  formula JSONB DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'all' CHECK (visibility IN ('all', 'admin', 'owner')),
  unit TEXT DEFAULT '',
  icon_name TEXT DEFAULT 'BarChart3',
  color TEXT DEFAULT 'blue',
  ordre INTEGER DEFAULT 0,
  actif BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(client_id, key)
);

-- 2) Table kpi_events: Événements IA pour calcul des KPI
CREATE TABLE IF NOT EXISTS public.kpi_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  user_id UUID,
  event_type TEXT NOT NULL,
  event_scope TEXT DEFAULT 'global',
  value NUMERIC DEFAULT 1,
  meta JSONB DEFAULT '{}',
  agent_id UUID REFERENCES public.agents(id) ON DELETE SET NULL,
  crew_id UUID REFERENCES public.crews(id) ON DELETE SET NULL,
  projet_id UUID REFERENCES public.projets(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3) Table kpi_snapshots: Snapshots pour historique et graphiques
CREATE TABLE IF NOT EXISTS public.kpi_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id UUID REFERENCES public.clients(id) ON DELETE CASCADE,
  kpi_key TEXT NOT NULL,
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  period_type TEXT NOT NULL DEFAULT 'daily' CHECK (period_type IN ('daily', 'weekly', 'monthly')),
  value NUMERIC NOT NULL DEFAULT 0,
  meta JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(client_id, kpi_key, period_start, period_type)
);

-- 4) Vue pour calcul dynamique des KPI de base
CREATE OR REPLACE VIEW public.kpi_calculated AS
SELECT 
  c.id as client_id,
  -- Images générées (depuis ai_artifacts)
  (SELECT COUNT(*) FROM ai_artifacts aa WHERE aa.client_id = c.id AND aa.artifact_type = 'image_generated') as images_generated,
  -- Documents analysés
  (SELECT COUNT(*) FROM ai_artifacts aa WHERE aa.client_id = c.id AND aa.artifact_type IN ('pdf_analysis', 'image_analysis')) as documents_analyzed,
  -- Contenus validés humainement
  (SELECT COUNT(*) FROM ai_artifacts aa WHERE aa.client_id = c.id AND aa.status = 'approved') as contents_approved,
  (SELECT COUNT(*) FROM ai_artifacts aa WHERE aa.client_id = c.id AND aa.status IN ('approved', 'rejected')) as contents_reviewed,
  -- Opérations IA totales
  (SELECT COUNT(*) FROM agent_operations ao WHERE ao.client_id = c.id) as total_operations,
  -- Temps moyen de traitement (ms)
  (SELECT AVG(duration_ms) FROM agent_operations ao WHERE ao.client_id = c.id AND duration_ms IS NOT NULL) as avg_processing_time_ms,
  -- Tokens utilisés
  (SELECT COALESCE(SUM(tokens_used), 0) FROM agent_operations ao WHERE ao.client_id = c.id) as total_tokens_used
FROM clients c;

-- 5) Fonction pour calculer les heures économisées
CREATE OR REPLACE FUNCTION public.calculate_hours_saved(p_client_id UUID, p_start_date DATE DEFAULT NULL, p_end_date DATE DEFAULT NULL)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_hours NUMERIC := 0;
  v_start DATE := COALESCE(p_start_date, '2000-01-01');
  v_end DATE := COALESCE(p_end_date, CURRENT_DATE);
BEGIN
  -- Estimation: 1 image générée = 2h travail graphiste
  -- 1 document analysé = 1h travail humain
  -- 1 validation = 0.5h
  SELECT 
    COALESCE(SUM(
      CASE ke.event_type
        WHEN 'image_generated' THEN 2
        WHEN 'document_analyzed' THEN 1
        WHEN 'content_validated' THEN 0.5
        WHEN 'text_generated' THEN 0.25
        ELSE 0.1
      END * ke.value
    ), 0)
  INTO v_hours
  FROM kpi_events ke
  WHERE ke.client_id = p_client_id
    AND ke.created_at::DATE BETWEEN v_start AND v_end;
  
  RETURN ROUND(v_hours, 1);
END;
$$;

-- 6) Fonction pour calculer la valeur économisée (€)
CREATE OR REPLACE FUNCTION public.calculate_value_saved(p_client_id UUID, p_start_date DATE DEFAULT NULL, p_end_date DATE DEFAULT NULL)
RETURNS NUMERIC
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_hours NUMERIC;
  v_hourly_rate NUMERIC := 50; -- Taux horaire moyen estimé
BEGIN
  v_hours := calculate_hours_saved(p_client_id, p_start_date, p_end_date);
  RETURN ROUND(v_hours * v_hourly_rate, 2);
END;
$$;

-- 7) Fonction pour obtenir les KPI visibles selon le rôle
CREATE OR REPLACE FUNCTION public.get_visible_kpi_definitions(p_client_id UUID, p_user_role TEXT)
RETURNS SETOF kpi_definitions
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  IF p_user_role = 'owner' OR p_user_role = 'admin_client' THEN
    -- Admin/Owner voit tout
    RETURN QUERY SELECT * FROM kpi_definitions 
    WHERE client_id = p_client_id AND actif = true 
    ORDER BY ordre;
  ELSIF p_user_role = 'referent_ia' THEN
    -- Referent IA voit all + admin
    RETURN QUERY SELECT * FROM kpi_definitions 
    WHERE client_id = p_client_id AND actif = true AND visibility IN ('all', 'admin')
    ORDER BY ordre;
  ELSE
    -- User standard voit seulement 'all'
    RETURN QUERY SELECT * FROM kpi_definitions 
    WHERE client_id = p_client_id AND actif = true AND visibility = 'all'
    ORDER BY ordre;
  END IF;
END;
$$;

-- 8) Fonction pour enregistrer un événement KPI
CREATE OR REPLACE FUNCTION public.log_kpi_event(
  p_client_id UUID,
  p_event_type TEXT,
  p_value NUMERIC DEFAULT 1,
  p_meta JSONB DEFAULT '{}',
  p_user_id UUID DEFAULT NULL,
  p_agent_id UUID DEFAULT NULL,
  p_crew_id UUID DEFAULT NULL,
  p_projet_id UUID DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_event_id UUID;
BEGIN
  INSERT INTO kpi_events (client_id, user_id, event_type, value, meta, agent_id, crew_id, projet_id)
  VALUES (p_client_id, p_user_id, p_event_type, p_value, p_meta, p_agent_id, p_crew_id, p_projet_id)
  RETURNING id INTO v_event_id;
  
  RETURN v_event_id;
END;
$$;

-- 9) Fonction dashboard KPI pour un client
CREATE OR REPLACE FUNCTION public.get_client_kpi_dashboard(
  p_client_id UUID,
  p_user_role TEXT,
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result JSONB;
  v_start DATE := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days');
  v_end DATE := COALESCE(p_end_date, CURRENT_DATE);
  v_hours_saved NUMERIC;
  v_value_saved NUMERIC;
  v_images_count BIGINT;
  v_docs_count BIGINT;
  v_validation_rate NUMERIC;
  v_avg_time NUMERIC;
  v_operations_count BIGINT;
BEGIN
  -- Calculs de base
  v_hours_saved := calculate_hours_saved(p_client_id, v_start, v_end);
  v_value_saved := calculate_value_saved(p_client_id, v_start, v_end);
  
  -- Images générées dans la période
  SELECT COUNT(*) INTO v_images_count
  FROM ai_artifacts
  WHERE client_id = p_client_id 
    AND artifact_type = 'image_generated'
    AND created_at::DATE BETWEEN v_start AND v_end;
  
  -- Documents analysés
  SELECT COUNT(*) INTO v_docs_count
  FROM ai_artifacts
  WHERE client_id = p_client_id 
    AND artifact_type IN ('pdf_analysis', 'image_analysis')
    AND created_at::DATE BETWEEN v_start AND v_end;
  
  -- Taux de validation
  SELECT 
    CASE 
      WHEN COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')) > 0 
      THEN ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'approved') / COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')), 1)
      ELSE 0 
    END
  INTO v_validation_rate
  FROM ai_artifacts
  WHERE client_id = p_client_id
    AND created_at::DATE BETWEEN v_start AND v_end;
  
  -- Temps moyen de traitement
  SELECT COALESCE(AVG(duration_ms), 0) INTO v_avg_time
  FROM agent_operations
  WHERE client_id = p_client_id
    AND created_at::DATE BETWEEN v_start AND v_end
    AND duration_ms IS NOT NULL;
  
  -- Nombre d'opérations
  SELECT COUNT(*) INTO v_operations_count
  FROM agent_operations
  WHERE client_id = p_client_id
    AND created_at::DATE BETWEEN v_start AND v_end;

  -- Construire le résultat selon le rôle
  v_result := jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'kpis', jsonb_build_object(
      'images_generated', v_images_count,
      'documents_analyzed', v_docs_count,
      'validation_rate', v_validation_rate,
      'avg_processing_time_ms', ROUND(v_avg_time),
      'total_operations', v_operations_count,
      'hours_saved', v_hours_saved
    )
  );
  
  -- Ajouter les données financières uniquement pour admin/owner
  IF p_user_role IN ('owner', 'admin_client', 'referent_ia') THEN
    v_result := v_result || jsonb_build_object(
      'financial', jsonb_build_object(
        'value_saved', v_value_saved,
        'hourly_rate', 50
      )
    );
  END IF;
  
  -- Ajouter le ROI uniquement pour owner
  IF p_user_role IN ('owner', 'admin_client') THEN
    v_result := v_result || jsonb_build_object(
      'roi', jsonb_build_object(
        'monthly_value_saved', v_value_saved,
        'estimated_cost', 500, -- Placeholder pour coût licence
        'roi_percent', CASE WHEN 500 > 0 THEN ROUND((v_value_saved - 500) / 500 * 100, 1) ELSE 0 END
      )
    );
  END IF;
  
  RETURN v_result;
END;
$$;

-- 10) Index pour performances
CREATE INDEX IF NOT EXISTS idx_kpi_events_client_type ON kpi_events(client_id, event_type);
CREATE INDEX IF NOT EXISTS idx_kpi_events_created_at ON kpi_events(created_at);
CREATE INDEX IF NOT EXISTS idx_kpi_snapshots_client_period ON kpi_snapshots(client_id, kpi_key, period_start);

-- 11) Trigger updated_at
CREATE OR REPLACE TRIGGER update_kpi_definitions_updated_at
  BEFORE UPDATE ON kpi_definitions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 12) RLS Policies
ALTER TABLE kpi_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE kpi_snapshots ENABLE ROW LEVEL SECURITY;

-- Policies pour kpi_definitions
CREATE POLICY "kpi_definitions_select_own_client" ON kpi_definitions
  FOR SELECT USING (client_id = get_user_client_id());

CREATE POLICY "kpi_definitions_admin_manage" ON kpi_definitions
  FOR ALL USING (client_id = get_user_client_id() AND is_client_admin());

-- Policies pour kpi_events (lecture seule pour clients)
CREATE POLICY "kpi_events_select_own_client" ON kpi_events
  FOR SELECT USING (client_id = get_user_client_id());

CREATE POLICY "kpi_events_insert_own_client" ON kpi_events
  FOR INSERT WITH CHECK (client_id = get_user_client_id());

-- Policies pour kpi_snapshots
CREATE POLICY "kpi_snapshots_select_own_client" ON kpi_snapshots
  FOR SELECT USING (client_id = get_user_client_id());

-- 13) Insérer les KPI par défaut (template global)
INSERT INTO kpi_definitions (client_id, key, label, description, visibility, unit, icon_name, color, ordre) VALUES
  (NULL, 'images_generated', 'Images générées', 'Nombre d''images créées par l''IA', 'all', '', 'Image', 'purple', 1),
  (NULL, 'documents_analyzed', 'Documents analysés', 'Nombre de documents traités par l''IA', 'all', '', 'FileText', 'blue', 2),
  (NULL, 'validation_rate', 'Taux de validation', 'Pourcentage de contenus validés humainement', 'all', '%', 'CheckCircle', 'green', 3),
  (NULL, 'avg_processing_time', 'Temps moyen traitement', 'Durée moyenne de traitement IA', 'all', 'ms', 'Clock', 'orange', 4),
  (NULL, 'hours_saved', 'Heures économisées', 'Estimation du temps économisé grâce à l''IA', 'admin', 'h', 'Timer', 'teal', 5),
  (NULL, 'value_saved', 'Valeur économisée', 'Estimation de la valeur économisée en euros', 'admin', '€', 'Euro', 'emerald', 6),
  (NULL, 'roi_monthly', 'ROI IA mensuel', 'Retour sur investissement de l''IA ce mois', 'owner', '%', 'TrendingUp', 'gold', 7)
ON CONFLICT DO NOTHING;