-- Drop the existing constraint and recreate with 'signature' type included
ALTER TABLE public.notifications_client DROP CONSTRAINT notifications_client_type_check;

ALTER TABLE public.notifications_client ADD CONSTRAINT notifications_client_type_check 
CHECK (type = ANY (ARRAY['document'::text, 'ticket'::text, 'agent'::text, 'projet'::text, 'general'::text, 'signature'::text]));