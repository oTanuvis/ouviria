ALTER TABLE public.books ADD COLUMN banner_url text;

CREATE OR REPLACE VIEW public.book_listing WITH (security_invoker = true) AS
 SELECT b.id,
    b.slug,
    b.title,
    b.synopsis,
    b.cover_url,
    b.sample_url,
    b.duration_seconds,
    b.status,
    b.featured,
    b.published_at,
    b.rating_avg,
    b.rating_count,
    b.listeners_count,
    b.created_at,
    b.author_id,
    b.narrator_id,
    b.category_id,
    a.name AS author_name,
    n.name AS narrator_name,
    c.name AS category_name,
    c.slug AS category_slug,
    b.banner_url
   FROM public.books b
     LEFT JOIN public.authors a ON a.id = b.author_id
     LEFT JOIN public.narrators n ON n.id = b.narrator_id
     LEFT JOIN public.categories c ON c.id = b.category_id;