-- Create leads table for storing contact and eligibility form submissions
CREATE TABLE public.leads (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  
  -- Contact information
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  position TEXT,
  
  -- Company information
  company_name TEXT NOT NULL,
  siret TEXT,
  sector TEXT,
  employee_count TEXT,
  annual_revenue TEXT,
  
  -- Form specific data
  message TEXT,
  source TEXT NOT NULL CHECK (source IN ('contact_form', 'eligibility_form')),
  is_eligible BOOLEAN,
  wants_contact BOOLEAN DEFAULT true,
  
  -- Tracking
  notification_sent BOOLEAN DEFAULT false
);

-- Enable Row Level Security
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;

-- Allow anonymous insert (public forms)
CREATE POLICY "Anyone can insert leads" 
ON public.leads 
FOR INSERT 
WITH CHECK (true);

-- Only authenticated users can read leads (for admin purposes)
CREATE POLICY "Authenticated users can read leads" 
ON public.leads 
FOR SELECT 
TO authenticated
USING (true);