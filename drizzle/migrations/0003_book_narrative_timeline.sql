CREATE TABLE public.book_characters (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE, name text NOT NULL, image_path text, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.book_environments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE, name text NOT NULL, effect text NOT NULL DEFAULT 'fog', color text NOT NULL DEFAULT '#6ea8ba', intensity numeric NOT NULL DEFAULT 0.6, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.chapter_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), chapter_id uuid NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE, start_seconds numeric NOT NULL, end_seconds numeric NOT NULL, kind text NOT NULL, character_id uuid REFERENCES public.book_characters(id) ON DELETE CASCADE, environment_id uuid REFERENCES public.book_environments(id) ON DELETE CASCADE, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX book_characters_book_idx ON public.book_characters(book_id,created_at,id);
CREATE INDEX book_environments_book_idx ON public.book_environments(book_id,created_at,id);
CREATE INDEX chapter_events_timeline_idx ON public.chapter_events(chapter_id,start_seconds,id);
CREATE INDEX chapter_events_character_idx ON public.chapter_events(character_id);
CREATE INDEX chapter_events_environment_idx ON public.chapter_events(environment_id);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.book_characters,public.book_environments,public.chapter_events TO authenticated;
GRANT ALL ON public.book_characters,public.book_environments,public.chapter_events TO service_role;
ALTER TABLE public.book_characters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.book_environments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chapter_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Read published characters or admin" ON public.book_characters FOR SELECT TO authenticated USING (book_id IN (SELECT id FROM public.books WHERE status='published') OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Read published environments or admin" ON public.book_environments FOR SELECT TO authenticated USING (book_id IN (SELECT id FROM public.books WHERE status='published') OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Read published events or admin" ON public.chapter_events FOR SELECT TO authenticated USING (chapter_id IN (SELECT c.id FROM public.chapters c JOIN public.books b ON b.id=c.book_id WHERE b.status='published') OR (SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins insert characters" ON public.book_characters FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins update characters" ON public.book_characters FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins delete characters" ON public.book_characters FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins insert environments" ON public.book_environments FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins update environments" ON public.book_environments FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins delete environments" ON public.book_environments FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins insert events" ON public.chapter_events FOR INSERT TO authenticated WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins update events" ON public.chapter_events FOR UPDATE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin'))) WITH CHECK ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE POLICY "Admins delete events" ON public.chapter_events FOR DELETE TO authenticated USING ((SELECT public.has_role((SELECT auth.uid()),'admin')));
CREATE FUNCTION public.validate_narrative_event() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
DECLARE bid uuid; duration integer;
BEGIN
 SELECT book_id,duration_seconds INTO bid,duration FROM public.chapters WHERE id=NEW.chapter_id;
 IF bid IS NULL OR NEW.start_seconds<0 OR NEW.end_seconds<=NEW.start_seconds OR NEW.end_seconds>duration THEN RAISE EXCEPTION 'Invalid timeline interval'; END IF;
 IF NEW.kind='character' THEN
  IF NEW.environment_id IS NOT NULL OR NEW.character_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.book_characters WHERE id=NEW.character_id AND book_id=bid) THEN RAISE EXCEPTION 'Invalid character for book'; END IF;
 ELSIF NEW.kind='environment' THEN
  IF NEW.character_id IS NOT NULL OR NEW.environment_id IS NULL OR NOT EXISTS(SELECT 1 FROM public.book_environments WHERE id=NEW.environment_id AND book_id=bid) THEN RAISE EXCEPTION 'Invalid environment for book'; END IF;
 ELSE RAISE EXCEPTION 'Invalid event kind'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER validate_narrative_event BEFORE INSERT OR UPDATE ON public.chapter_events FOR EACH ROW EXECUTE FUNCTION public.validate_narrative_event();