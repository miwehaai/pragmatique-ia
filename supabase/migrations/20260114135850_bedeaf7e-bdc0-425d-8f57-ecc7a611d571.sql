-- Créer le bucket pour les assets publics
INSERT INTO storage.buckets (id, name, public)
VALUES ('assets', 'assets', true)
ON CONFLICT (id) DO NOTHING;

-- Policy pour lecture publique
CREATE POLICY "Assets publics accessibles à tous" ON storage.objects
FOR SELECT USING (bucket_id = 'assets');

-- Policy pour upload par les admins
CREATE POLICY "Admins peuvent uploader des assets" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'assets' AND
  public.has_role(auth.uid(), 'admin')
);

-- Policy pour update par les admins
CREATE POLICY "Admins peuvent modifier des assets" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'assets' AND
  public.has_role(auth.uid(), 'admin')
);

-- Policy pour delete par les admins
CREATE POLICY "Admins peuvent supprimer des assets" ON storage.objects
FOR DELETE USING (
  bucket_id = 'assets' AND
  public.has_role(auth.uid(), 'admin')
);