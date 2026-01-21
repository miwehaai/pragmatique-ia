-- Add admin visibility control to kpi_definitions
ALTER TABLE public.kpi_definitions 
ADD COLUMN IF NOT EXISTS admin_visibility boolean DEFAULT true;

-- Update existing definitions to be visible to admin
UPDATE public.kpi_definitions SET admin_visibility = true WHERE admin_visibility IS NULL;

-- Function to get aggregated KPI dashboard for admin (all clients)
CREATE OR REPLACE FUNCTION public.get_admin_kpi_overview(
  p_start_date date DEFAULT NULL, 
  p_end_date date DEFAULT NULL,
  p_client_ids uuid[] DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result JSONB;
  v_start DATE := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days');
  v_end DATE := COALESCE(p_end_date, CURRENT_DATE);
  v_total_clients INTEGER;
  v_active_clients INTEGER;
  v_total_images BIGINT;
  v_total_docs BIGINT;
  v_total_operations BIGINT;
  v_total_hours_saved NUMERIC := 0;
  v_total_value_saved NUMERIC := 0;
  v_avg_validation_rate NUMERIC;
  v_avg_processing_time NUMERIC;
  v_client RECORD;
  v_clients_data JSONB := '[]';
  v_alerts JSONB := '[]';
  v_at_risk INTEGER := 0;
  v_high_performers INTEGER := 0;
BEGIN
  -- Get total and active clients
  SELECT COUNT(*) INTO v_total_clients FROM clients WHERE statut = 'actif';
  
  -- Filter clients if specified
  IF p_client_ids IS NOT NULL THEN
    SELECT COUNT(DISTINCT client_id) INTO v_active_clients
    FROM agent_operations
    WHERE client_id = ANY(p_client_ids) AND created_at::DATE BETWEEN v_start AND v_end;
  ELSE
    SELECT COUNT(DISTINCT client_id) INTO v_active_clients
    FROM agent_operations
    WHERE created_at::DATE BETWEEN v_start AND v_end;
  END IF;
  
  -- Aggregate totals
  SELECT 
    COUNT(*) FILTER (WHERE artifact_type = 'image_generated'),
    COUNT(*) FILTER (WHERE artifact_type IN ('pdf_analysis', 'image_analysis'))
  INTO v_total_images, v_total_docs
  FROM ai_artifacts
  WHERE created_at::DATE BETWEEN v_start AND v_end
    AND (p_client_ids IS NULL OR client_id = ANY(p_client_ids));
  
  SELECT COUNT(*) INTO v_total_operations
  FROM agent_operations
  WHERE created_at::DATE BETWEEN v_start AND v_end
    AND (p_client_ids IS NULL OR client_id = ANY(p_client_ids));
  
  -- Average validation rate
  SELECT 
    CASE WHEN COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')) > 0 
    THEN ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'approved') / COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')), 1)
    ELSE 0 END
  INTO v_avg_validation_rate
  FROM ai_artifacts
  WHERE created_at::DATE BETWEEN v_start AND v_end
    AND (p_client_ids IS NULL OR client_id = ANY(p_client_ids));
  
  -- Average processing time
  SELECT COALESCE(AVG(duration_ms), 0) INTO v_avg_processing_time
  FROM agent_operations
  WHERE created_at::DATE BETWEEN v_start AND v_end
    AND duration_ms IS NOT NULL
    AND (p_client_ids IS NULL OR client_id = ANY(p_client_ids));
  
  -- Per-client breakdown
  FOR v_client IN 
    SELECT c.id, c.nom_entreprise, c.secteur_activite
    FROM clients c
    WHERE c.statut = 'actif'
      AND (p_client_ids IS NULL OR c.id = ANY(p_client_ids))
    ORDER BY c.nom_entreprise
    LIMIT 100
  LOOP
    DECLARE
      v_client_ops BIGINT;
      v_client_images BIGINT;
      v_client_hours NUMERIC;
      v_client_value NUMERIC;
      v_client_rate NUMERIC;
      v_client_score INTEGER;
      v_client_color TEXT;
      v_client_item JSONB;
    BEGIN
      -- Operations count
      SELECT COUNT(*) INTO v_client_ops
      FROM agent_operations
      WHERE client_id = v_client.id AND created_at::DATE BETWEEN v_start AND v_end;
      
      -- Images count
      SELECT COUNT(*) INTO v_client_images
      FROM ai_artifacts
      WHERE client_id = v_client.id AND artifact_type = 'image_generated' AND created_at::DATE BETWEEN v_start AND v_end;
      
      -- Hours and value saved
      v_client_hours := calculate_hours_saved(v_client.id, v_start, v_end);
      v_client_value := calculate_value_saved(v_client.id, v_start, v_end);
      
      -- Validation rate
      SELECT 
        CASE WHEN COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')) > 0 
        THEN ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'approved') / COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')), 1)
        ELSE NULL END
      INTO v_client_rate
      FROM ai_artifacts
      WHERE client_id = v_client.id AND created_at::DATE BETWEEN v_start AND v_end;
      
      -- Calculate engagement score (0-100)
      v_client_score := CASE 
        WHEN v_client_ops = 0 THEN 0
        WHEN v_client_ops < 10 THEN 30
        WHEN v_client_ops < 50 THEN 50
        WHEN v_client_ops < 100 THEN 70
        ELSE 90
      END;
      
      -- Add validation rate to score
      IF v_client_rate IS NOT NULL THEN
        v_client_score := LEAST(100, v_client_score + ROUND(v_client_rate / 10));
      END IF;
      
      -- Determine color
      v_client_color := CASE 
        WHEN v_client_score >= 80 THEN 'green'
        WHEN v_client_score >= 60 THEN 'yellow'
        WHEN v_client_score >= 40 THEN 'orange'
        ELSE 'red'
      END;
      
      -- Track risk and performers
      IF v_client_score < 40 AND v_client_ops > 0 THEN
        v_at_risk := v_at_risk + 1;
        v_alerts := v_alerts || jsonb_build_object(
          'type', 'risk',
          'client_id', v_client.id,
          'client_name', v_client.nom_entreprise,
          'message', 'Faible engagement - Score: ' || v_client_score || '%',
          'score', v_client_score
        );
      ELSIF v_client_score >= 80 THEN
        v_high_performers := v_high_performers + 1;
      END IF;
      
      -- Aggregate totals
      v_total_hours_saved := v_total_hours_saved + v_client_hours;
      v_total_value_saved := v_total_value_saved + v_client_value;
      
      v_client_item := jsonb_build_object(
        'client_id', v_client.id,
        'client_name', v_client.nom_entreprise,
        'sector', v_client.secteur_activite,
        'operations', v_client_ops,
        'images', v_client_images,
        'hours_saved', v_client_hours,
        'value_saved', v_client_value,
        'validation_rate', v_client_rate,
        'score', v_client_score,
        'color', v_client_color
      );
      
      v_clients_data := v_clients_data || v_client_item;
    END;
  END LOOP;
  
  -- Build result
  v_result := jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'summary', jsonb_build_object(
      'total_clients', v_total_clients,
      'active_clients', v_active_clients,
      'total_images', v_total_images,
      'total_documents', v_total_docs,
      'total_operations', v_total_operations,
      'total_hours_saved', ROUND(v_total_hours_saved, 1),
      'total_value_saved', ROUND(v_total_value_saved, 2),
      'avg_validation_rate', v_avg_validation_rate,
      'avg_processing_time_ms', ROUND(v_avg_processing_time),
      'at_risk_clients', v_at_risk,
      'high_performers', v_high_performers
    ),
    'clients', v_clients_data,
    'alerts', v_alerts
  );
  
  RETURN v_result;
END;
$$;

-- Function to get detailed KPI for a specific client (admin view)
CREATE OR REPLACE FUNCTION public.get_admin_client_kpi_detail(
  p_client_id uuid,
  p_start_date date DEFAULT NULL,
  p_end_date date DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_result JSONB;
  v_start DATE := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days');
  v_end DATE := COALESCE(p_end_date, CURRENT_DATE);
  v_prev_start DATE := v_start - (v_end - v_start);
  v_prev_end DATE := v_start - INTERVAL '1 day';
  v_client RECORD;
  v_kpis JSONB := '[]';
  v_def RECORD;
  v_current_value NUMERIC;
  v_prev_value NUMERIC;
  v_trend NUMERIC;
  v_history JSONB := '[]';
  v_day RECORD;
BEGIN
  -- Get client info
  SELECT id, nom_entreprise, secteur_activite, email_contact, statut
  INTO v_client
  FROM clients WHERE id = p_client_id;
  
  IF v_client IS NULL THEN
    RETURN jsonb_build_object('error', 'Client not found');
  END IF;
  
  -- Get all KPIs (admin sees everything with admin_visibility = true)
  FOR v_def IN 
    SELECT DISTINCT ON (key) * FROM kpi_definitions 
    WHERE (client_id = p_client_id OR client_id IS NULL)
      AND actif = true
      AND admin_visibility = true
    ORDER BY key, client_id NULLS LAST
  LOOP
    -- Calculate values similar to get_enhanced_kpi_dashboard but for admin
    CASE v_def.key
      WHEN 'images_generated' THEN
        SELECT COUNT(*) INTO v_current_value FROM ai_artifacts
        WHERE client_id = p_client_id AND artifact_type = 'image_generated'
          AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COUNT(*) INTO v_prev_value FROM ai_artifacts
        WHERE client_id = p_client_id AND artifact_type = 'image_generated'
          AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
          
      WHEN 'documents_analyzed' THEN
        SELECT COUNT(*) INTO v_current_value FROM ai_artifacts
        WHERE client_id = p_client_id AND artifact_type IN ('pdf_analysis', 'image_analysis')
          AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COUNT(*) INTO v_prev_value FROM ai_artifacts
        WHERE client_id = p_client_id AND artifact_type IN ('pdf_analysis', 'image_analysis')
          AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
          
      WHEN 'validation_rate' THEN
        SELECT CASE WHEN COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')) > 0 
          THEN ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'approved') / COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')), 1)
          ELSE 0 END
        INTO v_current_value FROM ai_artifacts
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT CASE WHEN COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')) > 0 
          THEN ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'approved') / COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')), 1)
          ELSE 0 END
        INTO v_prev_value FROM ai_artifacts
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
          
      WHEN 'hours_saved' THEN
        v_current_value := calculate_hours_saved(p_client_id, v_start, v_end);
        v_prev_value := calculate_hours_saved(p_client_id, v_prev_start, v_prev_end);
        
      WHEN 'value_saved' THEN
        v_current_value := calculate_value_saved(p_client_id, v_start, v_end);
        v_prev_value := calculate_value_saved(p_client_id, v_prev_start, v_prev_end);
        
      WHEN 'total_operations' THEN
        SELECT COUNT(*) INTO v_current_value FROM agent_operations
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COUNT(*) INTO v_prev_value FROM agent_operations
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
        
      ELSE
        SELECT COALESCE(SUM(value), 0) INTO v_current_value FROM kpi_events
        WHERE client_id = p_client_id AND event_type = v_def.key
          AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COALESCE(SUM(value), 0) INTO v_prev_value FROM kpi_events
        WHERE client_id = p_client_id AND event_type = v_def.key
          AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
    END CASE;
    
    -- Calculate trend
    IF v_prev_value IS NOT NULL AND v_prev_value > 0 THEN
      v_trend := ROUND(((v_current_value - v_prev_value) / v_prev_value) * 100, 1);
    ELSIF v_current_value > 0 THEN
      v_trend := 100;
    ELSE
      v_trend := 0;
    END IF;
    
    v_kpis := v_kpis || jsonb_build_object(
      'key', v_def.key,
      'label', v_def.label,
      'value', ROUND(v_current_value, 2),
      'previous_value', ROUND(v_prev_value, 2),
      'trend', v_trend,
      'unit', v_def.unit,
      'visibility', v_def.visibility,
      'enabled', v_def.enabled
    );
  END LOOP;
  
  -- Get daily history for chart
  FOR v_day IN
    SELECT d::DATE as day
    FROM generate_series(v_start, v_end, '1 day'::interval) d
  LOOP
    v_history := v_history || jsonb_build_object(
      'date', v_day.day,
      'operations', (SELECT COUNT(*) FROM agent_operations WHERE client_id = p_client_id AND created_at::DATE = v_day.day),
      'artifacts', (SELECT COUNT(*) FROM ai_artifacts WHERE client_id = p_client_id AND created_at::DATE = v_day.day)
    );
  END LOOP;
  
  v_result := jsonb_build_object(
    'client', jsonb_build_object(
      'id', v_client.id,
      'name', v_client.nom_entreprise,
      'sector', v_client.secteur_activite,
      'email', v_client.email_contact,
      'status', v_client.statut
    ),
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'kpis', v_kpis,
    'history', v_history
  );
  
  RETURN v_result;
END;
$$;

-- Function to compare clients (anonymized benchmark)
CREATE OR REPLACE FUNCTION public.get_kpi_benchmarks(
  p_start_date date DEFAULT NULL,
  p_end_date date DEFAULT NULL,
  p_sector text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_start DATE := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days');
  v_end DATE := COALESCE(p_end_date, CURRENT_DATE);
  v_result JSONB;
  v_ops_stats JSONB;
  v_images_stats JSONB;
  v_hours_stats JSONB;
  v_value_stats JSONB;
BEGIN
  -- Operations benchmarks
  WITH client_ops AS (
    SELECT client_id, COUNT(*) as ops
    FROM agent_operations
    WHERE created_at::DATE BETWEEN v_start AND v_end
    GROUP BY client_id
  )
  SELECT jsonb_build_object(
    'min', COALESCE(MIN(ops), 0),
    'max', COALESCE(MAX(ops), 0),
    'avg', COALESCE(ROUND(AVG(ops), 1), 0),
    'median', COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY ops), 0),
    'p75', COALESCE(PERCENTILE_CONT(0.75) WITHIN GROUP (ORDER BY ops), 0),
    'p90', COALESCE(PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY ops), 0)
  ) INTO v_ops_stats FROM client_ops;
  
  -- Images benchmarks
  WITH client_images AS (
    SELECT client_id, COUNT(*) as images
    FROM ai_artifacts
    WHERE artifact_type = 'image_generated' AND created_at::DATE BETWEEN v_start AND v_end
    GROUP BY client_id
  )
  SELECT jsonb_build_object(
    'min', COALESCE(MIN(images), 0),
    'max', COALESCE(MAX(images), 0),
    'avg', COALESCE(ROUND(AVG(images), 1), 0),
    'median', COALESCE(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY images), 0)
  ) INTO v_images_stats FROM client_images;
  
  v_result := jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'operations', v_ops_stats,
    'images', v_images_stats,
    'sector_filter', p_sector
  );
  
  RETURN v_result;
END;
$$;