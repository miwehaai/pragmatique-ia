-- Add structured address fields to clients table
ALTER TABLE public.clients 
ADD COLUMN IF NOT EXISTS code_postal text,
ADD COLUMN IF NOT EXISTS ville text;