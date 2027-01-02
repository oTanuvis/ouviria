CREATE TABLE public.home_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  position integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  layout text NOT NULL DEFAULT 'cover' CHECK (layout IN ('cover', 'image')),
  eyebrow text NOT NULL DEFAULT '' CHECK (char_length(eyebrow) <= 80),
  title text NOT NULL CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  title_highlight text NOT NULL DEFAULT '' CHECK (char_length(title_highlight) <= 80),
  body text NOT NULL DEFAULT '' CHECK (char_length(body) <= 400),
  footnote text NOT NULL DEFAULT '' CHECK (char_length(footnote) <= 120),
  side_label text NOT NULL DEFAULT '' CHECK (char_length(side_label) <= 60),
  cover_label text NOT NULL DEFAULT '' CHECK (char_length(cover_label) <= 40),
  button_label text NOT NULL DEFAULT '' CHECK (char_length(button_label) <= 40),
  button_kind text NOT NULL DEFAULT 'catalog' CHECK (button_kind IN ('catalog', 'book', 'link')),
  button_url text CHECK (button_url IS NULL OR (button_url ~ '^https://[^[:space:]]+$' AND char_length(button_url) <= 500)),
  book_id uuid REFERENCES public.books(id) ON DELETE SET NULL,
  show_sample boolean NOT NULL DEFAULT true,
  image_path text CHECK (image_path IS NULL OR char_length(image_path) <= 200),
  image_width integer CHECK (image_width IS NULL OR image_width BETWEEN 1 AND 20000),
  image_height integer CHECK (image_height IS NULL OR image_height BETWEEN 1 AND 20000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT home_banners_image_layout CHECK (layout <> 'image' OR (image_path IS NOT NULL AND image_width IS NOT NULL AND image_height IS NOT NULL)),
  CONSTRAINT home_banners_link_target CHECK (button_kind <> 'link' OR button_url IS NOT NULL)
);
CREATE INDEX home_banners_active_position_idx ON public.home_banners (active, position, id);
CREATE INDEX home_banners_book_id_idx ON public.home_banners (book_id);
CREATE INDEX home_banners_image_path_idx ON public.home_banners (image_path);

GRANT SELECT ON public.home_banners TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.home_banners TO authenticated;
GRANT ALL ON public.home_banners TO service_role;

ALTER TABLE public.home_banners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Visitors see active home banners" ON public.home_banners FOR SELECT TO anon USING (active);
CREATE POLICY "Signed-in see active home banners, admins all" ON public.home_banners FOR SELECT TO authenticated USING (active OR (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add home banners" ON public.home_banners FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins change home banners" ON public.home_banners FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins remove home banners" ON public.home_banners FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins read home banner media" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'home-banners' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins upload home banner media" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'home-banners' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update home banner media" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'home-banners' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))) WITH CHECK (bucket_id = 'home-banners' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete home banner media" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'home-banners' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));