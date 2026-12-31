DROP POLICY IF EXISTS "Read character media" ON storage.objects;
CREATE POLICY "Admins read character media" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'characters' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));