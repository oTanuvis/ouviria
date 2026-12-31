ALTER TABLE public.profiles
  ADD COLUMN username text,
  ADD COLUMN username_changed_at timestamptz,
  ADD COLUMN banner_url text,
  ADD COLUMN show_favorites boolean NOT NULL DEFAULT true;

ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_format CHECK (username ~ '^[a-z0-9_]{3,20}$');
CREATE UNIQUE INDEX profiles_username_key ON public.profiles (username);

CREATE OR REPLACE FUNCTION public.username_reserved(_username text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  select _username = any (array['admin','administrador','ouviria','suporte','moderador','moderacao','root','sistema','perfil','api','null','undefined','lovable','oficial'])
$$;

CREATE OR REPLACE FUNCTION public.generate_username(_name text) RETURNS text
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public AS $$
declare
  base text;
  candidate text;
begin
  base := left(regexp_replace(lower(translate(coalesce(_name, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ',
    'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn')), '[^a-z0-9_]+', '', 'g'), 14);
  if char_length(base) < 3 then base := 'ouvinte'; end if;
  candidate := base;
  loop
    exit when not public.username_reserved(candidate)
      and not exists (select 1 from public.profiles where username = candidate);
    candidate := base || (floor(random() * 90000) + 10000)::int::text;
  end loop;
  return candidate;
end $$;
REVOKE ALL ON FUNCTION public.generate_username(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.profiles_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
declare
  actor uuid := auth.uid();
  own_file text := '^/api/public/media/avatars/' || new.id::text || '/[A-Za-z0-9_-]+\.[A-Za-z0-9]+$';
begin
  if tg_op = 'INSERT' then
    if new.username is null then new.username := public.generate_username(new.display_name); end if;
    new.username_changed_at := null;
    return new;
  end if;

  new.id := old.id;
  -- The day someone joined is permanent.
  new.created_at := old.created_at;

  if new.username is distinct from old.username then
    if new.username is null or new.username !~ '^[a-z0-9_]{3,20}$' then
      raise exception 'username_invalid' using errcode = 'P0001';
    end if;
    if actor is not null then
      if public.username_reserved(new.username) then
        raise exception 'username_reserved' using errcode = 'P0001';
      end if;
      if old.username_changed_at is not null and old.username_changed_at > now() - interval '30 days'
         and not public.has_role(actor, 'admin') then
        raise exception 'username_cooldown' using errcode = 'P0001';
      end if;
    end if;
    new.username_changed_at := case when old.username is null then null else now() end;
  else
    new.username_changed_at := old.username_changed_at;
  end if;

  if actor is not null then
    if new.display_name is distinct from old.display_name and char_length(btrim(new.display_name)) not between 1 and 80 then
      raise exception 'display_name_invalid' using errcode = 'P0001';
    end if;
    if new.avatar_url is distinct from old.avatar_url and new.avatar_url is not null and new.avatar_url !~ own_file then
      raise exception 'profile_image_invalid' using errcode = 'P0001';
    end if;
    if new.banner_url is distinct from old.banner_url and new.banner_url is not null and new.banner_url !~ own_file then
      raise exception 'profile_image_invalid' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

CREATE TRIGGER profiles_guard BEFORE INSERT OR UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.profiles_guard();

DO $$
declare r record;
begin
  for r in select id, display_name from public.profiles where username is null order by created_at, id loop
    update public.profiles set username = public.generate_username(r.display_name) where id = r.id;
  end loop;
end $$;

-- Badges
CREATE TABLE public.badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 500),
  icon text NOT NULL DEFAULT 'award',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.badges TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.badges TO authenticated;
GRANT ALL ON public.badges TO service_role;
ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors read badges" ON public.badges FOR SELECT TO anon USING (true);
CREATE POLICY "Users read badges" ON public.badges FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins insert badges" ON public.badges FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins update badges" ON public.badges FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete badges" ON public.badges FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE TABLE public.user_badges (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES public.badges(id) ON DELETE CASCADE,
  awarded_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, badge_id)
);
CREATE INDEX user_badges_badge_id_idx ON public.user_badges (badge_id);
GRANT SELECT ON public.user_badges TO anon;
GRANT SELECT, INSERT, DELETE ON public.user_badges TO authenticated;
GRANT ALL ON public.user_badges TO service_role;
ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors read awarded badges" ON public.user_badges FOR SELECT TO anon USING (true);
CREATE POLICY "Users read awarded badges" ON public.user_badges FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins award badges" ON public.user_badges FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins remove badges" ON public.user_badges FOR DELETE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));

-- Chapter comments
CREATE TABLE public.chapter_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id uuid NOT NULL REFERENCES public.chapters(id) ON DELETE CASCADE,
  book_id uuid NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 2000),
  hidden boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX chapter_comments_chapter_idx ON public.chapter_comments (chapter_id, created_at DESC, id);
CREATE INDEX chapter_comments_user_idx ON public.chapter_comments (user_id, created_at DESC);
CREATE INDEX chapter_comments_book_idx ON public.chapter_comments (book_id);
CREATE INDEX chapter_comments_created_idx ON public.chapter_comments (created_at DESC, id);

CREATE OR REPLACE FUNCTION public.chapter_comments_guard() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
declare
  actor uuid := auth.uid();
  owner_book uuid;
begin
  select book_id into owner_book from public.chapters where id = new.chapter_id;
  if owner_book is null then raise exception 'chapter_not_found' using errcode = 'P0001'; end if;
  new.book_id := owner_book;
  new.body := btrim(new.body);
  if actor is not null then
    new.hidden := false;
    new.created_at := now();
    if (select count(*) from public.chapter_comments where user_id = actor and created_at > now() - interval '1 minute') >= 5 then
      raise exception 'comment_rate_limit' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
CREATE TRIGGER chapter_comments_guard BEFORE INSERT ON public.chapter_comments
FOR EACH ROW EXECUTE FUNCTION public.chapter_comments_guard();

GRANT SELECT ON public.chapter_comments TO anon;
GRANT SELECT, INSERT, DELETE ON public.chapter_comments TO authenticated;
GRANT UPDATE (hidden) ON public.chapter_comments TO authenticated;
GRANT ALL ON public.chapter_comments TO service_role;
ALTER TABLE public.chapter_comments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors read visible comments" ON public.chapter_comments FOR SELECT TO anon
  USING (NOT hidden AND book_id IN (SELECT id FROM public.books WHERE status = 'published'));
CREATE POLICY "Users read visible, own, admins all" ON public.chapter_comments FOR SELECT TO authenticated
  USING ((NOT hidden AND book_id IN (SELECT id FROM public.books WHERE status = 'published'))
    OR user_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Users write own comment" ON public.chapter_comments FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND NOT (select public.is_blocked())
    AND chapter_id IN (SELECT id FROM public.chapters));
CREATE POLICY "Admins moderate comments" ON public.chapter_comments FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Users delete own comment, admins any" ON public.chapter_comments FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));