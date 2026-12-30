-- ===== Enums =====
create type public.app_role as enum ('admin', 'user');
create type public.book_status as enum ('draft', 'published');

-- ===== Profiles =====
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.profiles to anon, authenticated;
grant update (display_name, avatar_url, updated_at) on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "Profiles are readable" on public.profiles for select to anon, authenticated using (true);
create policy "Users update own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- ===== Roles =====
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select, insert, delete on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create policy "Read own roles or admin" on public.user_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins grant roles" on public.user_roles for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins revoke roles of others" on public.user_roles for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')) and user_id <> (select auth.uid()));

-- ===== Blocks =====
create table public.user_blocks (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  blocked_by uuid,
  created_at timestamptz not null default now()
);
grant select, insert, delete on public.user_blocks to authenticated;
grant all on public.user_blocks to service_role;
alter table public.user_blocks enable row level security;
create policy "Read own block or admin" on public.user_blocks for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins block others" on public.user_blocks for insert to authenticated
  with check ((select public.has_role((select auth.uid()), 'admin')) and user_id <> (select auth.uid()));
create policy "Admins unblock" on public.user_blocks for delete to authenticated
  using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.is_blocked()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks where user_id = auth.uid())
$$;
revoke execute on function public.is_blocked() from public, anon;
grant execute on function public.is_blocked() to authenticated, service_role;

-- ===== Catalog reference tables =====
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  created_at timestamptz not null default now()
);
create table public.authors (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  bio text not null default '',
  created_at timestamptz not null default now()
);
create table public.narrators (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
grant select on public.categories, public.authors, public.narrators to anon, authenticated;
grant insert, update, delete on public.categories, public.authors, public.narrators to authenticated;
grant all on public.categories, public.authors, public.narrators to service_role;
alter table public.categories enable row level security;
alter table public.authors enable row level security;
alter table public.narrators enable row level security;

create policy "Anyone reads categories" on public.categories for select to anon, authenticated using (true);
create policy "Admins insert categories" on public.categories for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update categories" on public.categories for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete categories" on public.categories for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Anyone reads authors" on public.authors for select to anon, authenticated using (true);
create policy "Admins insert authors" on public.authors for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update authors" on public.authors for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete authors" on public.authors for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create policy "Anyone reads narrators" on public.narrators for select to anon, authenticated using (true);
create policy "Admins insert narrators" on public.narrators for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update narrators" on public.narrators for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete narrators" on public.narrators for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Books =====
create table public.books (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  synopsis text not null default '',
  author_id uuid references public.authors(id) on delete set null,
  narrator_id uuid references public.narrators(id) on delete set null,
  category_id uuid references public.categories(id) on delete set null,
  cover_url text,
  sample_url text,
  duration_seconds integer not null default 0,
  status public.book_status not null default 'draft',
  featured boolean not null default false,
  published_at timestamptz,
  rating_avg numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  listeners_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index books_author_id_idx on public.books (author_id);
create index books_narrator_id_idx on public.books (narrator_id);
create index books_category_id_idx on public.books (category_id);
create index books_status_published_idx on public.books (status, published_at desc);
grant select on public.books to anon, authenticated;
grant insert, update, delete on public.books to authenticated;
grant all on public.books to service_role;
alter table public.books enable row level security;
create policy "Visitors read published books" on public.books for select to anon using (status = 'published');
create policy "Users read published books, admins all" on public.books for select to authenticated
  using (status = 'published' or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert books" on public.books for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update books" on public.books for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete books" on public.books for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

-- ===== Chapters =====
create table public.chapters (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references public.books(id) on delete cascade,
  position integer not null default 0,
  title text not null,
  audio_path text,
  duration_seconds integer not null default 0,
  created_at timestamptz not null default now()
);
create index chapters_book_position_idx on public.chapters (book_id, position);
grant select on public.chapters to anon, authenticated;
grant insert, update, delete on public.chapters to authenticated;
grant all on public.chapters to service_role;
alter table public.chapters enable row level security;
create policy "Visitors read chapters of published books" on public.chapters for select to anon
  using (book_id in (select id from public.books where status = 'published'));
create policy "Users read chapters of published books, admins all" on public.chapters for select to authenticated
  using (book_id in (select id from public.books where status = 'published') or (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins insert chapters" on public.chapters for insert to authenticated with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update chapters" on public.chapters for update to authenticated using ((select public.has_role((select auth.uid()), 'admin'))) with check ((select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete chapters" on public.chapters for delete to authenticated using ((select public.has_role((select auth.uid()), 'admin')));

create or replace function public.refresh_book_duration()
returns trigger language plpgsql security definer set search_path = public as $$
declare _book uuid;
begin
  _book := coalesce(new.book_id, old.book_id);
  update public.books set duration_seconds = coalesce((select sum(duration_seconds) from public.chapters where book_id = _book), 0) where id = _book;
  if tg_op = 'UPDATE' and old.book_id <> new.book_id then
    update public.books set duration_seconds = coalesce((select sum(duration_seconds) from public.chapters where book_id = old.book_id), 0) where id = old.book_id;
  end if;
  return null;
end $$;
revoke execute on function public.refresh_book_duration() from public, anon, authenticated;
create trigger chapters_refresh_duration after insert or update or delete on public.chapters
  for each row execute function public.refresh_book_duration();

-- ===== Listing view (runs with the caller's access) =====
create view public.book_listing with (security_invoker = true) as
select b.id, b.slug, b.title, b.synopsis, b.cover_url, b.sample_url, b.duration_seconds, b.status, b.featured,
       b.published_at, b.rating_avg, b.rating_count, b.listeners_count, b.created_at,
       b.author_id, b.narrator_id, b.category_id,
       a.name as author_name, n.name as narrator_name, c.name as category_name, c.slug as category_slug
from public.books b
left join public.authors a on a.id = b.author_id
left join public.narrators n on n.id = b.narrator_id
left join public.categories c on c.id = b.category_id;
grant select on public.book_listing to anon, authenticated, service_role;

-- ===== Progress =====
create table public.progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  chapter_id uuid references public.chapters(id) on delete set null,
  position_seconds numeric not null default 0,
  completed boolean not null default false,
  listened_seconds integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, book_id)
);
create index progress_user_updated_idx on public.progress (user_id, updated_at desc);
create index progress_book_id_idx on public.progress (book_id);
create index progress_chapter_id_idx on public.progress (chapter_id);
grant select, insert, update, delete on public.progress to authenticated;
grant all on public.progress to service_role;
alter table public.progress enable row level security;
create policy "Own progress select" on public.progress for select to authenticated using (user_id = (select auth.uid()));
create policy "Own progress insert" on public.progress for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own progress update" on public.progress for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own progress delete" on public.progress for delete to authenticated using (user_id = (select auth.uid()));

create or replace function public.save_progress(_book_id uuid, _chapter_id uuid, _position numeric, _completed boolean, _listened_delta integer)
returns void language sql security invoker set search_path = public as $$
  insert into public.progress (user_id, book_id, chapter_id, position_seconds, completed, listened_seconds, updated_at)
  values (auth.uid(), _book_id, _chapter_id, greatest(_position, 0), _completed, least(greatest(_listened_delta, 0), 120), now())
  on conflict (user_id, book_id) do update
    set chapter_id = excluded.chapter_id,
        position_seconds = excluded.position_seconds,
        completed = excluded.completed,
        listened_seconds = public.progress.listened_seconds + excluded.listened_seconds,
        updated_at = now();
$$;
revoke execute on function public.save_progress(uuid, uuid, numeric, boolean, integer) from public, anon;
grant execute on function public.save_progress(uuid, uuid, numeric, boolean, integer) to authenticated;

create or replace function public.refresh_book_listeners()
returns trigger language plpgsql security definer set search_path = public as $$
declare _book uuid;
begin
  _book := coalesce(new.book_id, old.book_id);
  update public.books set listeners_count = (select count(*) from public.progress where book_id = _book) where id = _book;
  return null;
end $$;
revoke execute on function public.refresh_book_listeners() from public, anon, authenticated;
create trigger progress_refresh_listeners after insert or delete on public.progress
  for each row execute function public.refresh_book_listeners();

-- ===== Favorites =====
create table public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, book_id)
);
create index favorites_book_id_idx on public.favorites (book_id);
grant select, insert, delete on public.favorites to authenticated;
grant all on public.favorites to service_role;
alter table public.favorites enable row level security;
create policy "Own favorites select" on public.favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "Own favorites insert" on public.favorites for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own favorites delete" on public.favorites for delete to authenticated using (user_id = (select auth.uid()));

-- ===== Bookmarks =====
create table public.bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  chapter_id uuid not null references public.chapters(id) on delete cascade,
  position_seconds numeric not null default 0,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index bookmarks_user_book_idx on public.bookmarks (user_id, book_id, created_at desc);
create index bookmarks_book_id_idx on public.bookmarks (book_id);
create index bookmarks_chapter_id_idx on public.bookmarks (chapter_id);
grant select, insert, update, delete on public.bookmarks to authenticated;
grant all on public.bookmarks to service_role;
alter table public.bookmarks enable row level security;
create policy "Own bookmarks select" on public.bookmarks for select to authenticated using (user_id = (select auth.uid()));
create policy "Own bookmarks insert" on public.bookmarks for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Own bookmarks update" on public.bookmarks for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Own bookmarks delete" on public.bookmarks for delete to authenticated using (user_id = (select auth.uid()));

-- ===== Reviews =====
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  book_id uuid not null references public.books(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text not null default '',
  hidden boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, book_id)
);
create index reviews_book_created_idx on public.reviews (book_id, created_at desc);
grant select on public.reviews to anon, authenticated;
grant insert (user_id, book_id, rating, comment) on public.reviews to authenticated;
grant update (rating, comment, updated_at) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;
grant all on public.reviews to service_role;
alter table public.reviews enable row level security;
create policy "Visitors read visible reviews" on public.reviews for select to anon using (not hidden);
create policy "Users read visible, own, admins all" on public.reviews for select to authenticated
  using (not hidden or user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));
create policy "Users write own review" on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and not (select public.is_blocked()));
create policy "Users edit own review" on public.reviews for update to authenticated
  using (user_id = (select auth.uid()) and not (select public.is_blocked()))
  with check (user_id = (select auth.uid()));
create policy "Users delete own review, admins any" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.has_role((select auth.uid()), 'admin')));

create or replace function public.refresh_book_rating()
returns trigger language plpgsql security definer set search_path = public as $$
declare _book uuid;
begin
  _book := coalesce(new.book_id, old.book_id);
  update public.books b set
    rating_avg = coalesce((select round(avg(rating)::numeric, 2) from public.reviews where book_id = _book and not hidden), 0),
    rating_count = (select count(*) from public.reviews where book_id = _book and not hidden)
  where b.id = _book;
  return null;
end $$;
revoke execute on function public.refresh_book_rating() from public, anon, authenticated;
create trigger reviews_refresh_rating after insert or update or delete on public.reviews
  for each row execute function public.refresh_book_rating();

create or replace function public.admin_set_review_hidden(_review_id uuid, _hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'forbidden';
  end if;
  update public.reviews set hidden = _hidden where id = _review_id;
end $$;
revoke execute on function public.admin_set_review_hidden(uuid, boolean) from public, anon;
grant execute on function public.admin_set_review_hidden(uuid, boolean) to authenticated;

-- ===== Admin overview =====
create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.has_role(auth.uid(), 'admin') then
    raise exception 'forbidden';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'books', (select count(*) from public.books),
    'published_books', (select count(*) from public.books where status = 'published'),
    'listened_seconds', (select coalesce(sum(listened_seconds), 0) from public.progress),
    'top_books', coalesce((
      select jsonb_agg(t) from (
        select b.id, b.title, count(p.user_id) as listeners, coalesce(sum(p.listened_seconds), 0) as listened_seconds
        from public.books b join public.progress p on p.book_id = b.id
        group by b.id, b.title
        order by coalesce(sum(p.listened_seconds), 0) desc, count(p.user_id) desc
        limit 5
      ) t), '[]'::jsonb)
  );
end $$;
revoke execute on function public.admin_stats() from public, anon;
grant execute on function public.admin_stats() to authenticated;

-- ===== Signup: profile + roles (first account becomes admin) =====
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('ouviria_first_admin'));
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), nullif(new.raw_user_meta_data ->> 'full_name', ''), nullif(new.raw_user_meta_data ->> 'name', ''), split_part(coalesce(new.email, 'Ouvinte'), '@', 1)),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture')
  )
  on conflict (id) do nothing;
  insert into public.user_roles (user_id, role) values (new.id, 'user') on conflict do nothing;
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles (user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ===== Storage policies =====
create policy "Admins read catalog files" on storage.objects for select to authenticated
  using (bucket_id in ('covers', 'samples') and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins upload catalog files" on storage.objects for insert to authenticated
  with check (bucket_id in ('covers', 'samples', 'audio') and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins update catalog files" on storage.objects for update to authenticated
  using (bucket_id in ('covers', 'samples', 'audio') and (select public.has_role((select auth.uid()), 'admin')))
  with check (bucket_id in ('covers', 'samples', 'audio') and (select public.has_role((select auth.uid()), 'admin')));
create policy "Admins delete catalog files" on storage.objects for delete to authenticated
  using (bucket_id in ('covers', 'samples', 'audio') and (select public.has_role((select auth.uid()), 'admin')));
create policy "Signed-in listeners read full audio" on storage.objects for select to authenticated
  using (
    bucket_id = 'audio' and (
      (select public.has_role((select auth.uid()), 'admin'))
      or (
        not (select public.is_blocked())
        and (storage.foldername(name))[1] in (select id::text from public.books where status = 'published')
      )
    )
  );
create policy "Users read own avatar files" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users update own avatar" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "Users delete own avatar" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- ===== Reference rows =====
insert into public.categories (id, name, slug) values
  ('10000000-0000-0000-0000-000000000001', 'Ficção', 'ficcao'),
  ('10000000-0000-0000-0000-000000000002', 'Suspense', 'suspense'),
  ('10000000-0000-0000-0000-000000000003', 'Romance', 'romance'),
  ('10000000-0000-0000-0000-000000000004', 'Fantasia', 'fantasia'),
  ('10000000-0000-0000-0000-000000000005', 'Biografia', 'biografia'),
  ('10000000-0000-0000-0000-000000000006', 'Desenvolvimento pessoal', 'desenvolvimento-pessoal');
