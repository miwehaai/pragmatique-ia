-- Add missing columns to kpi_definitions for configurability
ALTER TABLE public.kpi_definitions 
ADD COLUMN IF NOT EXISTS enabled boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS threshold jsonb DEFAULT '{}';

-- Update default KPI definitions to be enabled by default
UPDATE public.kpi_definitions SET enabled = true WHERE client_id IS NULL;

-- Create enhanced function to get KPI dashboard with scores and trends
CREATE OR REPLACE FUNCTION public.get_enhanced_kpi_dashboard(
  p_client_id uuid, 
  p_user_role text, 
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
  v_kpis JSONB := '[]';
  v_start DATE := COALESCE(p_start_date, CURRENT_DATE - INTERVAL '30 days');
  v_end DATE := COALESCE(p_end_date, CURRENT_DATE);
  v_prev_start DATE := v_start - (v_end - v_start);
  v_prev_end DATE := v_start - INTERVAL '1 day';
  v_def RECORD;
  v_current_value NUMERIC;
  v_prev_value NUMERIC;
  v_target NUMERIC;
  v_benchmark NUMERIC;
  v_score INTEGER;
  v_color TEXT;
  v_trend NUMERIC;
  v_kpi_item JSONB;
BEGIN
  -- Iterate through enabled KPI definitions visible to this role
  FOR v_def IN 
    SELECT * FROM kpi_definitions 
    WHERE (client_id = p_client_id OR client_id IS NULL)
      AND actif = true
      AND enabled = true
      AND (
        visibility = 'all' 
        OR (visibility = 'admin' AND p_user_role IN ('admin_client', 'owner', 'referent_ia'))
        OR (visibility = 'owner' AND p_user_role IN ('admin_client', 'owner'))
      )
    ORDER BY ordre
  LOOP
    -- Calculate current value based on key
    CASE v_def.key
      WHEN 'images_generated' THEN
        SELECT COUNT(*) INTO v_current_value
        FROM ai_artifacts
        WHERE client_id = p_client_id 
          AND artifact_type = 'image_generated'
          AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COUNT(*) INTO v_prev_value
        FROM ai_artifacts
        WHERE client_id = p_client_id 
          AND artifact_type = 'image_generated'
          AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
          
      WHEN 'documents_analyzed' THEN
        SELECT COUNT(*) INTO v_current_value
        FROM ai_artifacts
        WHERE client_id = p_client_id 
          AND artifact_type IN ('pdf_analysis', 'image_analysis')
          AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COUNT(*) INTO v_prev_value
        FROM ai_artifacts
        WHERE client_id = p_client_id 
          AND artifact_type IN ('pdf_analysis', 'image_analysis')
          AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
          
      WHEN 'validation_rate' THEN
        SELECT 
          CASE WHEN COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')) > 0 
          THEN ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'approved') / COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')), 1)
          ELSE 0 END
        INTO v_current_value
        FROM ai_artifacts
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT 
          CASE WHEN COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')) > 0 
          THEN ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'approved') / COUNT(*) FILTER (WHERE status IN ('approved', 'rejected')), 1)
          ELSE 0 END
        INTO v_prev_value
        FROM ai_artifacts
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
          
      WHEN 'avg_processing_time' THEN
        SELECT COALESCE(AVG(duration_ms) / 1000, 0) INTO v_current_value
        FROM agent_operations
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_start AND v_end AND duration_ms IS NOT NULL;
        SELECT COALESCE(AVG(duration_ms) / 1000, 0) INTO v_prev_value
        FROM agent_operations
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_prev_start AND v_prev_end AND duration_ms IS NOT NULL;
          
      WHEN 'hours_saved' THEN
        v_current_value := calculate_hours_saved(p_client_id, v_start, v_end);
        v_prev_value := calculate_hours_saved(p_client_id, v_prev_start, v_prev_end);
        
      WHEN 'value_saved' THEN
        v_current_value := calculate_value_saved(p_client_id, v_start, v_end);
        v_prev_value := calculate_value_saved(p_client_id, v_prev_start, v_prev_end);
        
      WHEN 'roi_monthly' THEN
        v_current_value := calculate_value_saved(p_client_id, v_start, v_end);
        v_prev_value := calculate_value_saved(p_client_id, v_prev_start, v_prev_end);
        -- ROI = (value_saved - cost) / cost * 100
        -- Assuming 500€ monthly cost for now
        v_current_value := CASE WHEN 500 > 0 THEN ROUND((v_current_value - 500) / 500 * 100, 1) ELSE 0 END;
        v_prev_value := CASE WHEN 500 > 0 THEN ROUND((v_prev_value - 500) / 500 * 100, 1) ELSE 0 END;
        
      WHEN 'total_operations' THEN
        SELECT COUNT(*) INTO v_current_value
        FROM agent_operations
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COUNT(*) INTO v_prev_value
        FROM agent_operations
        WHERE client_id = p_client_id AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
        
      ELSE
        -- Custom KPI from kpi_events
        SELECT COALESCE(SUM(value), 0) INTO v_current_value
        FROM kpi_events
        WHERE client_id = p_client_id AND event_type = v_def.key
          AND created_at::DATE BETWEEN v_start AND v_end;
        SELECT COALESCE(SUM(value), 0) INTO v_prev_value
        FROM kpi_events
        WHERE client_id = p_client_id AND event_type = v_def.key
          AND created_at::DATE BETWEEN v_prev_start AND v_prev_end;
    END CASE;
    
    -- Extract target and benchmark from threshold
    v_target := (v_def.threshold->>'target')::NUMERIC;
    v_benchmark := (v_def.threshold->>'benchmark')::NUMERIC;
    
    -- Calculate score (0-100)
    IF v_target IS NOT NULL AND v_target > 0 THEN
      v_score := LEAST(100, ROUND(v_current_value / v_target * 100));
    ELSIF v_def.key = 'validation_rate' THEN
      v_score := ROUND(v_current_value);
    ELSIF v_def.key = 'roi_monthly' THEN
      v_score := CASE 
        WHEN v_current_value >= 100 THEN 100
        WHEN v_current_value >= 50 THEN 80
        WHEN v_current_value >= 0 THEN 60
        ELSE 40
      END;
    ELSE
      v_score := CASE 
        WHEN v_current_value > 0 THEN 70 
        ELSE 50 
      END;
    END IF;
    
    -- Determine color based on score
    v_color := CASE 
      WHEN v_score >= 80 THEN 'green'
      WHEN v_score >= 60 THEN 'yellow'
      WHEN v_score >= 40 THEN 'orange'
      ELSE 'red'
    END;
    
    -- Calculate trend percentage
    IF v_prev_value IS NOT NULL AND v_prev_value > 0 THEN
      v_trend := ROUND(((v_current_value - v_prev_value) / v_prev_value) * 100, 1);
    ELSIF v_current_value > 0 THEN
      v_trend := 100;
    ELSE
      v_trend := 0;
    END IF;
    
    -- Build KPI item
    v_kpi_item := jsonb_build_object(
      'key', v_def.key,
      'label', v_def.label,
      'description', v_def.description,
      'value', ROUND(v_current_value, 2),
      'unit', v_def.unit,
      'target', v_target,
      'benchmark', v_benchmark,
      'score', v_score,
      'color', v_color,
      'trend', v_trend,
      'icon_name', v_def.icon_name,
      'visibility', v_def.visibility
    );
    
    v_kpis := v_kpis || v_kpi_item;
  END LOOP;
  
  v_result := jsonb_build_object(
    'period', jsonb_build_object('start', v_start, 'end', v_end),
    'kpis', v_kpis
  );
  
  RETURN v_result;
END;
$$;

-- Function to toggle KPI enabled state (admin only)
CREATE OR REPLACE FUNCTION public.toggle_kpi_enabled(
  p_client_id uuid,
  p_kpi_key text,
  p_enabled boolean
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_exists boolean;
BEGIN
  -- Check if client-specific definition exists
  SELECT EXISTS(SELECT 1 FROM kpi_definitions WHERE client_id = p_client_id AND key = p_kpi_key) INTO v_exists;
  
  IF v_exists THEN
    UPDATE kpi_definitions SET enabled = p_enabled, updated_at = NOW()
    WHERE client_id = p_client_id AND key = p_kpi_key;
  ELSE
    -- Copy from global definition
    INSERT INTO kpi_definitions (client_id, key, label, description, visibility, unit, icon_name, color, ordre, enabled, threshold, actif)
    SELECT p_client_id, key, label, description, visibility, unit, icon_name, color, ordre, p_enabled, threshold, actif
    FROM kpi_definitions WHERE client_id IS NULL AND key = p_kpi_key;
  END IF;
  
  RETURN true;
END;
$$;

-- Function to update KPI threshold/target (admin only)
CREATE OR REPLACE FUNCTION public.update_kpi_threshold(
  p_client_id uuid,
  p_kpi_key text,
  p_threshold jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_exists boolean;
BEGIN
  SELECT EXISTS(SELECT 1 FROM kpi_definitions WHERE client_id = p_client_id AND key = p_kpi_key) INTO v_exists;
  
  IF v_exists THEN
    UPDATE kpi_definitions SET threshold = p_threshold, updated_at = NOW()
    WHERE client_id = p_client_id AND key = p_kpi_key;
  ELSE
    INSERT INTO kpi_definitions (client_id, key, label, description, visibility, unit, icon_name, color, ordre, enabled, threshold, actif)
    SELECT p_client_id, key, label, description, visibility, unit, icon_name, color, ordre, enabled, p_threshold, actif
    FROM kpi_definitions WHERE client_id IS NULL AND key = p_kpi_key;
  END IF;
  
  RETURN true;
END;
$$;

-- Add updated_at column if missing
ALTER TABLE public.kpi_definitions 
ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

-- Add trigger for updated_at
DROP TRIGGER IF EXISTS update_kpi_definitions_updated_at ON kpi_definitions;
CREATE TRIGGER update_kpi_definitions_updated_at
  BEFORE UPDATE ON kpi_definitions
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();