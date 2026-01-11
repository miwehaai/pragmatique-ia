-- Create enum for lead status
CREATE TYPE public.lead_status AS ENUM ('nouveau', 'contacte', 'qualifie', 'converti', 'perdu');

-- Add status column to leads table
ALTER TABLE public.leads 
ADD COLUMN status public.lead_status NOT NULL DEFAULT 'nouveau';

-- Add notes column for internal notes
ALTER TABLE public.leads
ADD COLUMN notes_internes text;

-- Add converted_client_id to track conversion
ALTER TABLE public.leads
ADD COLUMN converted_client_id uuid REFERENCES public.clients(id);

-- Add updated_at column
ALTER TABLE public.leads
ADD COLUMN updated_at timestamp with time zone DEFAULT now();

-- Create trigger for updated_at
CREATE TRIGGER update_leads_updated_at
BEFORE UPDATE ON public.leads
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();