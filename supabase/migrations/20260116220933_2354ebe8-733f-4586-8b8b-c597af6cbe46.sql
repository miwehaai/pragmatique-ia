-- Recréer les vues avec SECURITY INVOKER (par défaut dans PostgreSQL récent)
-- pour que les politiques RLS s'appliquent selon l'utilisateur qui query

DROP VIEW IF EXISTS public.ollama_model_stats;
DROP VIEW IF EXISTS public.ollama_client_stats;

-- Vue agrégée pour les statistiques par modèle (SECURITY INVOKER implicite)
CREATE VIEW public.ollama_model_stats 
WITH (security_invoker = on)
AS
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

-- Vue pour les statistiques par client (SECURITY INVOKER)
CREATE VIEW public.ollama_client_stats
WITH (security_invoker = on)
AS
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