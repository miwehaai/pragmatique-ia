-- Create enum for document types
CREATE TYPE public.document_type AS ENUM ('nda', 'subcontract', 'quote', 'invoice', 'support_contract', 'bpi_file');

-- Create table for generated documents history
CREATE TABLE public.generated_documents (
    id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
    document_type document_type NOT NULL,
    recipient_name TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    recipient_company TEXT,
    document_data JSONB NOT NULL,
    sent_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable Row Level Security
ALTER TABLE public.generated_documents ENABLE ROW LEVEL SECURITY;

-- Create policies for admin access only
CREATE POLICY "Admins can view all documents" 
ON public.generated_documents 
FOR SELECT 
USING (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can insert documents" 
ON public.generated_documents 
FOR INSERT 
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

CREATE POLICY "Admins can delete documents" 
ON public.generated_documents 
FOR DELETE 
USING (has_role(auth.uid(), 'admin'::app_role));