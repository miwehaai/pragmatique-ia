-- Allow internal deployments without a client
ALTER TABLE public.crew_deployments ALTER COLUMN client_id DROP NOT NULL;
ALTER TABLE public.agent_deployments ALTER COLUMN client_id DROP NOT NULL;