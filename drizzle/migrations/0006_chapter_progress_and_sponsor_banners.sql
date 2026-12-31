CREATE TABLE public.chapter_progress (
  user_id uuid NOT NULL,
  chapter_id uuid NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  position_seconds numeric NOT NULL DEFAULT 0 CHECK (position_seconds >= 0),
  completed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, chapter_id)
);
CREATE INDEX chapter_progress_user_book_idx ON public.chapter_progress (user_id, book_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.chapter_progress TO authenticated;
ALTER TABLE public.chapter_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own chapter progress select" ON public.chapter_progress FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()));
CREATE POLICY "Own chapter progress insert" ON public.chapter_progress FOR INSERT TO authenticated WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Own chapter progress update" ON public.chapter_progress FOR UPDATE TO authenticated USING (user_id = (SELECT auth.uid())) WITH CHECK (user_id = (SELECT auth.uid()));
CREATE POLICY "Own chapter progress delete" ON public.chapter_progress FOR DELETE TO authenticated USING (user_id = (SELECT auth.uid()));

INSERT INTO public.chapter_progress (user_id, chapter_id, book_id, position_seconds, completed, updated_at)
SELECT p.user_id, c.id, c.book_id, greatest(p.position_seconds, 0), p.completed, p.updated_at
FROM public.progress p JOIN public.chapters c ON c.id = p.chapter_id AND c.book_id = p.book_id
ON CONFLICT DO NOTHING;

CREATE OR REPLACE FUNCTION public.save_progress(_book_id uuid, _chapter_id uuid, _position numeric, _completed boolean, _listened_delta integer)
 RETURNS void
 LANGUAGE sql
 SET search_path TO 'public'
AS $function$
  insert into public.progress (user_id, book_id, chapter_id, position_seconds, completed, listened_seconds, updated_at)
  values (auth.uid(), _book_id, _chapter_id, greatest(_position, 0), _completed, least(greatest(_listened_delta, 0), 120), now())
  on conflict (user_id, book_id) do update
    set chapter_id = excluded.chapter_id,
        position_seconds = excluded.position_seconds,
        completed = excluded.completed,
        listened_seconds = public.progress.listened_seconds + excluded.listened_seconds,
        updated_at = now();
  insert into public.chapter_progress (user_id, chapter_id, book_id, position_seconds, completed, updated_at)
  select auth.uid(), c.id, c.book_id, greatest(_position, 0),
         case when c.duration_seconds > 3 then greatest(_position, 0) >= c.duration_seconds - 3 else false end, now()
  from public.chapters c
  where c.id = _chapter_id and c.book_id = _book_id
  on conflict (user_id, chapter_id) do update
    set position_seconds = excluded.position_seconds,
        completed = excluded.completed,
        updated_at = now();
$function$;

CREATE TABLE public.sponsor_banners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  link_url text NOT NULL CHECK (link_url ~ '^https://' AND char_length(link_url) <= 500),
  image_path text NOT NULL,
  image_width integer NOT NULL CHECK (image_width > 0),
  image_height integer NOT NULL CHECK (image_height > 0),
  placement text NOT NULL CHECK (placement IN ('home', 'catalog', 'book', 'player')),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sponsor_banners TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sponsor_banners TO authenticated;
ALTER TABLE public.sponsor_banners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone sees active sponsor banners" ON public.sponsor_banners FOR SELECT TO anon, authenticated USING (active);
CREATE POLICY "Admins read all sponsor banners" ON public.sponsor_banners FOR SELECT TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins add sponsor banners" ON public.sponsor_banners FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins change sponsor banners" ON public.sponsor_banners FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins remove sponsor banners" ON public.sponsor_banners FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

CREATE POLICY "Admins read sponsor media" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'sponsors' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins upload sponsor media" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'sponsors' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins update sponsor media" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'sponsors' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))) WITH CHECK (bucket_id = 'sponsors' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
CREATE POLICY "Admins delete sponsor media" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'sponsors' AND (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));