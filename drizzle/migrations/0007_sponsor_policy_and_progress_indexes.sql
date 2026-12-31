CREATE INDEX chapter_progress_chapter_idx ON public.chapter_progress (chapter_id);
CREATE INDEX chapter_progress_book_idx ON public.chapter_progress (book_id);
DROP POLICY "Anyone sees active sponsor banners" ON public.sponsor_banners;
DROP POLICY "Admins read all sponsor banners" ON public.sponsor_banners;
CREATE POLICY "Visitors see active sponsor banners" ON public.sponsor_banners FOR SELECT TO anon USING (active);
CREATE POLICY "Signed-in see active banners, admins all" ON public.sponsor_banners FOR SELECT TO authenticated USING (active OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));