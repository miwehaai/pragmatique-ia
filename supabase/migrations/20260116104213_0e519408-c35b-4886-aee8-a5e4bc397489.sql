-- Add column to track if user needs password change
ALTER TABLE public.utilisateurs_client 
ADD COLUMN IF NOT EXISTS must_change_password boolean DEFAULT false,
ADD COLUMN IF NOT EXISTS temp_password_created_at timestamp with time zone;

-- Comment for documentation
COMMENT ON COLUMN public.utilisateurs_client.must_change_password IS 'Indicates if user must change their password on first login';
COMMENT ON COLUMN public.utilisateurs_client.temp_password_created_at IS 'Timestamp when temporary password was created';