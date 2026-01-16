-- Add must_change_password column to partenaires table
ALTER TABLE public.partenaires 
ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS temp_password_created_at TIMESTAMP WITH TIME ZONE;