-- Create helper functions for calculating hours and value saved from operation type and duration

-- Function to estimate hours saved based on operation type and duration
CREATE OR REPLACE FUNCTION public.estimate_hours_saved(
  p_operation_type TEXT,
  p_duration_ms INTEGER
)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_multiplier NUMERIC;
BEGIN
  -- Each operation type has a different human-equivalent time multiplier
  v_multiplier := CASE p_operation_type
    WHEN 'image_generation' THEN 0.5  -- 30 min saved per image
    WHEN 'document_analysis' THEN 1.0  -- 1 hour saved per document
    WHEN 'text_generation' THEN 0.25   -- 15 min saved
    WHEN 'code_generation' THEN 2.0    -- 2 hours saved
    WHEN 'data_extraction' THEN 0.75   -- 45 min saved
    WHEN 'translation' THEN 0.5        -- 30 min saved
    WHEN 'summarization' THEN 0.33     -- 20 min saved
    WHEN 'chat' THEN 0.1               -- 6 min saved
    ELSE 0.25                          -- Default 15 min
  END;
  
  RETURN v_multiplier;
END;
$$;

-- Function to estimate monetary value saved based on operation type and duration
CREATE OR REPLACE FUNCTION public.estimate_value_saved(
  p_operation_type TEXT,
  p_duration_ms INTEGER
)
RETURNS NUMERIC
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  v_hourly_rate NUMERIC := 50.0; -- Average hourly rate in EUR
  v_hours NUMERIC;
BEGIN
  v_hours := estimate_hours_saved(p_operation_type, p_duration_ms);
  RETURN v_hours * v_hourly_rate;
END;
$$;

-- Now update the get_admin_kpi_overview to use the new functions
CREATE OR REPLACE FUNCTION public.get_admin_kpi_overview(
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL,
  p_client_ids UUID[] DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_start DATE;
  v_end DATE;
  v_result JSONB;
  v_summary JSONB;
  v_clients JSONB;
  v_alerts JSONB;
BEGIN
  -- Default period: last 30 days
  v_end := COALESCE(p_end_date, CURRENT_DATE);
  v_start := COALESCE(p_start_date, v_end - INTERVAL '30 days');
  
  -- Calculate summary across all clients
  SELECT jsonb_build_object(
    'total_clients', (SELECT COUNT(*) FROM clients),
    'active_clients', (
      SELECT COUNT(DISTINCT client_id) 
      FROM agent_operations 
      WHERE created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'total_images', (
      SELECT COUNT(*) 
      FROM ai_artifacts 
      WHERE artifact_type = 'image' 
        AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'total_documents', (
      SELECT COUNT(*) 
      FROM ai_artifacts 
      WHERE artifact_type IN ('document', 'pdf', 'report') 
        AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'total_operations', (
      SELECT COUNT(*) 
      FROM agent_operations 
      WHERE created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'total_hours_saved', (
      SELECT COALESCE(SUM(estimate_hours_saved(operation_type, COALESCE(duration_ms, 0)::int)), 0)
      FROM agent_operations 
      WHERE created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'total_value_saved', (
      SELECT COALESCE(SUM(estimate_value_saved(operation_type, COALESCE(duration_ms, 0)::int)), 0)
      FROM agent_operations 
      WHERE created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'avg_validation_rate', (
      SELECT COALESCE(
        ROUND(100.0 * COUNT(*) FILTER (WHERE is_approved = true) / NULLIF(COUNT(*), 0), 1),
        0
      )
      FROM ai_artifacts 
      WHERE created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'avg_processing_time_ms', (
      SELECT COALESCE(AVG(duration_ms), 0)
      FROM agent_operations 
      WHERE duration_ms IS NOT NULL
        AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    ),
    'at_risk_clients', 0,
    'high_performers', 0
  ) INTO v_summary;
  
  -- Get per-client breakdown
  WITH client_stats AS (
    SELECT 
      c.id AS client_id,
      c.nom_entreprise AS client_name,
      c.secteur_activite AS sector,
      COALESCE(op_counts.operations, 0) AS operations,
      COALESCE(img_counts.images, 0) AS images,
      COALESCE(op_counts.hours_saved, 0) AS hours_saved,
      COALESCE(op_counts.value_saved, 0) AS value_saved,
      COALESCE(art_counts.validation_rate, 0) AS validation_rate
    FROM clients c
    LEFT JOIN (
      SELECT 
        client_id,
        COUNT(*) AS operations,
        SUM(estimate_hours_saved(operation_type, COALESCE(duration_ms, 0)::int)) AS hours_saved,
        SUM(estimate_value_saved(operation_type, COALESCE(duration_ms, 0)::int)) AS value_saved
      FROM agent_operations
      WHERE created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
      GROUP BY client_id
    ) op_counts ON c.id = op_counts.client_id
    LEFT JOIN (
      SELECT 
        client_id,
        COUNT(*) AS images
      FROM ai_artifacts
      WHERE artifact_type = 'image'
        AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
      GROUP BY client_id
    ) img_counts ON c.id = img_counts.client_id
    LEFT JOIN (
      SELECT 
        client_id,
        ROUND(100.0 * COUNT(*) FILTER (WHERE is_approved = true) / NULLIF(COUNT(*), 0), 1) AS validation_rate
      FROM ai_artifacts
      WHERE created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
      GROUP BY client_id
    ) art_counts ON c.id = art_counts.client_id
    WHERE (p_client_ids IS NULL OR c.id = ANY(p_client_ids))
  ),
  scored_clients AS (
    SELECT 
      cs.*,
      -- Simple engagement score: weighted sum
      LEAST(100, ROUND(
        (cs.operations * 0.3) + 
        (cs.images * 0.2) + 
        (cs.hours_saved * 2) + 
        (COALESCE(cs.validation_rate, 0) * 0.5)
      ))::int AS score
    FROM client_stats cs
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'client_id', sc.client_id,
      'client_name', sc.client_name,
      'sector', sc.sector,
      'operations', sc.operations,
      'images', sc.images,
      'hours_saved', ROUND(sc.hours_saved::numeric, 1),
      'value_saved', ROUND(sc.value_saved::numeric, 0),
      'validation_rate', sc.validation_rate,
      'score', sc.score,
      'color', CASE 
        WHEN sc.score >= 80 THEN 'green'
        WHEN sc.score >= 60 THEN 'yellow'
        WHEN sc.score >= 40 THEN 'orange'
        ELSE 'red'
      END
    ) ORDER BY sc.score DESC
  ), '[]'::jsonb) INTO v_clients
  FROM scored_clients sc;
  
  -- Generate alerts for at-risk and high-performing clients
  WITH alert_data AS (
    SELECT 
      c.client_id,
      c.client_name,
      c.score,
      CASE 
        WHEN c.score < 30 THEN 'risk'
        WHEN c.score >= 85 THEN 'opportunity'
        ELSE 'info'
      END AS alert_type,
      CASE 
        WHEN c.score < 30 THEN 'Client à risque: faible utilisation IA'
        WHEN c.score >= 85 THEN 'Client performant: potentiel d''expansion'
        ELSE 'Activité normale'
      END AS message
    FROM (
      SELECT 
        sc.client_id,
        sc.client_name,
        LEAST(100, ROUND(
          (sc.operations * 0.3) + 
          (sc.images * 0.2) + 
          (sc.hours_saved * 2) + 
          (COALESCE(sc.validation_rate, 0) * 0.5)
        ))::int AS score
      FROM (
        SELECT 
          c.id AS client_id,
          c.nom_entreprise AS client_name,
          COALESCE((SELECT COUNT(*) FROM agent_operations WHERE client_id = c.id AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'), 0) AS operations,
          COALESCE((SELECT COUNT(*) FROM ai_artifacts WHERE client_id = c.id AND artifact_type = 'image' AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'), 0) AS images,
          COALESCE((SELECT SUM(estimate_hours_saved(operation_type, COALESCE(duration_ms, 0)::int)) FROM agent_operations WHERE client_id = c.id AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'), 0) AS hours_saved,
          COALESCE((SELECT ROUND(100.0 * COUNT(*) FILTER (WHERE is_approved = true) / NULLIF(COUNT(*), 0), 1) FROM ai_artifacts WHERE client_id = c.id AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'), 0) AS validation_rate
        FROM clients c
        WHERE (p_client_ids IS NULL OR c.id = ANY(p_client_ids))
      ) sc
    ) c
    WHERE c.score < 30 OR c.score >= 85
  )
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'type', ad.alert_type,
      'client_id', ad.client_id,
      'client_name', ad.client_name,
      'message', ad.message,
      'score', ad.score
    )
  ), '[]'::jsonb) INTO v_alerts
  FROM alert_data ad;
  
  -- Update summary with at_risk and high_performers counts
  v_summary := v_summary || jsonb_build_object(
    'at_risk_clients', (SELECT COUNT(*) FROM jsonb_array_elements(v_alerts) a WHERE a->>'type' = 'risk'),
    'high_performers', (SELECT COUNT(*) FROM jsonb_array_elements(v_alerts) a WHERE a->>'type' = 'opportunity')
  );
  
  -- Build final result
  v_result := jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'summary', v_summary,
    'clients', v_clients,
    'alerts', v_alerts
  );
  
  RETURN v_result;
END;
$$;

-- Also fix get_admin_client_kpi_detail
CREATE OR REPLACE FUNCTION public.get_admin_client_kpi_detail(
  p_client_id UUID,
  p_start_date DATE DEFAULT NULL,
  p_end_date DATE DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_start DATE;
  v_end DATE;
  v_result JSONB;
  v_client JSONB;
  v_kpis JSONB;
  v_history JSONB;
BEGIN
  v_end := COALESCE(p_end_date, CURRENT_DATE);
  v_start := COALESCE(p_start_date, v_end - INTERVAL '30 days');
  
  -- Get client info
  SELECT jsonb_build_object(
    'id', c.id,
    'name', c.nom_entreprise,
    'sector', c.secteur_activite,
    'email', c.email_contact,
    'status', 'active'
  ) INTO v_client
  FROM clients c
  WHERE c.id = p_client_id;
  
  IF v_client IS NULL THEN
    RETURN jsonb_build_object('error', 'Client not found');
  END IF;
  
  -- Calculate KPIs with previous period comparison
  WITH current_period AS (
    SELECT 
      COUNT(*) AS operations,
      COUNT(*) FILTER (WHERE operation_type = 'image_generation') AS images,
      SUM(estimate_hours_saved(operation_type, COALESCE(duration_ms, 0)::int)) AS hours_saved,
      SUM(estimate_value_saved(operation_type, COALESCE(duration_ms, 0)::int)) AS value_saved,
      AVG(duration_ms) AS avg_duration
    FROM agent_operations
    WHERE client_id = p_client_id
      AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
  ),
  previous_period AS (
    SELECT 
      COUNT(*) AS operations,
      COUNT(*) FILTER (WHERE operation_type = 'image_generation') AS images,
      SUM(estimate_hours_saved(operation_type, COALESCE(duration_ms, 0)::int)) AS hours_saved,
      SUM(estimate_value_saved(operation_type, COALESCE(duration_ms, 0)::int)) AS value_saved,
      AVG(duration_ms) AS avg_duration
    FROM agent_operations
    WHERE client_id = p_client_id
      AND created_at >= v_start - (v_end - v_start) 
      AND created_at < v_start
  )
  SELECT jsonb_agg(kpi) INTO v_kpis
  FROM (
    SELECT jsonb_build_object(
      'key', 'operations',
      'label', 'Opérations IA',
      'value', COALESCE(cp.operations, 0),
      'previous_value', COALESCE(pp.operations, 0),
      'trend', CASE 
        WHEN COALESCE(pp.operations, 0) = 0 THEN 0
        ELSE ROUND(100.0 * (cp.operations - pp.operations) / pp.operations, 1)
      END,
      'unit', '',
      'visibility', 'all',
      'enabled', true
    ) AS kpi FROM current_period cp, previous_period pp
    UNION ALL
    SELECT jsonb_build_object(
      'key', 'images',
      'label', 'Images générées',
      'value', COALESCE(cp.images, 0),
      'previous_value', COALESCE(pp.images, 0),
      'trend', CASE 
        WHEN COALESCE(pp.images, 0) = 0 THEN 0
        ELSE ROUND(100.0 * (cp.images - pp.images) / pp.images, 1)
      END,
      'unit', '',
      'visibility', 'all',
      'enabled', true
    ) FROM current_period cp, previous_period pp
    UNION ALL
    SELECT jsonb_build_object(
      'key', 'hours_saved',
      'label', 'Heures économisées',
      'value', ROUND(COALESCE(cp.hours_saved, 0)::numeric, 1),
      'previous_value', ROUND(COALESCE(pp.hours_saved, 0)::numeric, 1),
      'trend', CASE 
        WHEN COALESCE(pp.hours_saved, 0) = 0 THEN 0
        ELSE ROUND(100.0 * (cp.hours_saved - pp.hours_saved) / pp.hours_saved, 1)
      END,
      'unit', 'h',
      'visibility', 'admin',
      'enabled', true
    ) FROM current_period cp, previous_period pp
    UNION ALL
    SELECT jsonb_build_object(
      'key', 'value_saved',
      'label', 'Valeur économisée',
      'value', ROUND(COALESCE(cp.value_saved, 0)::numeric, 0),
      'previous_value', ROUND(COALESCE(pp.value_saved, 0)::numeric, 0),
      'trend', CASE 
        WHEN COALESCE(pp.value_saved, 0) = 0 THEN 0
        ELSE ROUND(100.0 * (cp.value_saved - pp.value_saved) / pp.value_saved, 1)
      END,
      'unit', '€',
      'visibility', 'owner',
      'enabled', true
    ) FROM current_period cp, previous_period pp
  ) kpis;
  
  -- Get activity history
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'date', d::date,
      'operations', COALESCE(day_ops.cnt, 0),
      'artifacts', COALESCE(day_arts.cnt, 0)
    ) ORDER BY d
  ), '[]'::jsonb) INTO v_history
  FROM generate_series(v_start, v_end, '1 day'::interval) d
  LEFT JOIN (
    SELECT DATE(created_at) AS day, COUNT(*) AS cnt
    FROM agent_operations
    WHERE client_id = p_client_id
      AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    GROUP BY DATE(created_at)
  ) day_ops ON d::date = day_ops.day
  LEFT JOIN (
    SELECT DATE(created_at) AS day, COUNT(*) AS cnt
    FROM ai_artifacts
    WHERE client_id = p_client_id
      AND created_at >= v_start AND created_at <= v_end + INTERVAL '1 day'
    GROUP BY DATE(created_at)
  ) day_arts ON d::date = day_arts.day;
  
  v_result := jsonb_build_object(
    'client', v_client,
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'kpis', v_kpis,
    'history', v_history
  );
  
  RETURN v_result;
END;
$$;