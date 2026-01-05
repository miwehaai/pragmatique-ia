-- Create storage bucket for client documents
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'documents-clients',
  'documents-clients',
  false,
  10485760, -- 10MB limit
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']
);

-- RLS policies for the bucket
-- Clients can upload their own documents
CREATE POLICY "Clients can upload their documents"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'documents-clients'
  AND (storage.foldername(name))[1] = get_user_client_id()::text
);

-- Clients can view their own documents
CREATE POLICY "Clients can view their documents"
ON storage.objects
FOR SELECT
USING (
  bucket_id = 'documents-clients'
  AND (storage.foldername(name))[1] = get_user_client_id()::text
);

-- Clients can delete their own documents
CREATE POLICY "Clients can delete their documents"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'documents-clients'
  AND (storage.foldername(name))[1] = get_user_client_id()::text
);

-- Admins can access all documents
CREATE POLICY "Admins can access all client documents"
ON storage.objects
FOR ALL
USING (
  bucket_id = 'documents-clients'
  AND has_role(auth.uid(), 'admin'::app_role)
)
WITH CHECK (
  bucket_id = 'documents-clients'
  AND has_role(auth.uid(), 'admin'::app_role)
);