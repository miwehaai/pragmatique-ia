-- Table pour stocker les métriques détaillées de chaque requête LLM Ollama
CREATE TABLE public.ollama_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid REFERENCES public.clients(id) ON DELETE CASCADE NOT NULL,
  agent_id uuid REFERENCES public.agents_ia(id) ON DELETE SET NULL,
  crew_id uuid REFERENCES public.crews_crewai(id) ON DELETE SET NULL,
  execution_id uuid REFERENCES public.executions_crewai(id) ON DELETE SET NULL,
  
  -- Modèle et source
  model_name text NOT NULL,
  source text DEFAULT 'crewai' CHECK (source IN ('crewai', 'sandbox', 'api', 'lovable_ai')),
  
  -- Métriques de performance
  prompt_tokens integer,
  completion_tokens integer,
  total_tokens integer,
  inference_time_ms integer,
  total_latency_ms integer,
  
  -- Statut
  status text DEFAULT 'success' CHECK (status IN ('success', 'error', 'timeout')),
  error_type text,
  error_message text,
  
  -- Contexte
  endpoint text,
  metadata jsonb DEFAULT '{}'::jsonb,
  
  created_at timestamptz DEFAULT now()
);

-- Index pour les requêtes analytiques
CREATE INDEX idx_ollama_metrics_client ON public.ollama_metrics(client_id);
CREATE INDEX idx_ollama_metrics_model ON public.ollama_metrics(model_name);
CREATE INDEX idx_ollama_metrics_created ON public.ollama_metrics(created_at DESC);
CREATE INDEX idx_ollama_metrics_status ON public.ollama_metrics(status);
CREATE INDEX idx_ollama_metrics_source ON public.ollama_metrics(source);

-- Enable RLS
ALTER TABLE public.ollama_metrics ENABLE ROW LEVEL SECURITY;

-- RLS policy pour les admins
CREATE POLICY "Admins can manage ollama_metrics"
ON public.ollama_metrics
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role));

-- Vue agrégée pour les statistiques par modèle et par jour
CREATE OR REPLACE VIEW public.ollama_model_stats AS
SELECT 
  model_name,
  DATE_TRUNC('day', created_at)::date as date,
  COUNT(*) as total_requests,
  COUNT(*) FILTER (WHERE status = 'success') as successful_requests,
  COUNT(*) FILTER (WHERE status = 'error') as failed_requests,
  COUNT(*) FILTER (WHERE status = 'timeout') as timeout_requests,
  ROUND(AVG(inference_time_ms)::numeric, 0) as avg_inference_ms,
  ROUND(AVG(total_latency_ms)::numeric, 0) as avg_latency_ms,
  ROUND(PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY total_latency_ms)::numeric, 0) as p50_latency_ms,
  ROUND(PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY total_latency_ms)::numeric, 0) as p95_latency_ms,
  ROUND(PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY total_latency_ms)::numeric, 0) as p99_latency_ms,
  COALESCE(SUM(total_tokens), 0) as total_tokens,
  COALESCE(SUM(prompt_tokens), 0) as total_prompt_tokens,
  COALESCE(SUM(completion_tokens), 0) as total_completion_tokens,
  ROUND(AVG(total_tokens)::numeric, 0) as avg_tokens_per_request,
  ROUND((COUNT(*) FILTER (WHERE status = 'error')::numeric / NULLIF(COUNT(*), 0) * 100)::numeric, 2) as error_rate
FROM public.ollama_metrics
GROUP BY model_name, DATE_TRUNC('day', created_at);

-- Vue pour les statistiques par client
CREATE OR REPLACE VIEW public.ollama_client_stats AS
SELECT 
  client_id,
  model_name,
  source,
  DATE_TRUNC('day', created_at)::date as date,
  COUNT(*) as total_requests,
  COUNT(*) FILTER (WHERE status = 'success') as successful_requests,
  COUNT(*) FILTER (WHERE status = 'error') as failed_requests,
  ROUND(AVG(total_latency_ms)::numeric, 0) as avg_latency_ms,
  COALESCE(SUM(total_tokens), 0) as total_tokens,
  ROUND((COUNT(*) FILTER (WHERE status = 'error')::numeric / NULLIF(COUNT(*), 0) * 100)::numeric, 2) as error_rate
FROM public.ollama_metrics
GROUP BY client_id, model_name, source, DATE_TRUNC('day', created_at);