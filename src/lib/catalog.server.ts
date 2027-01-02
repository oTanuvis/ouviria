import { supabasePublic } from "@/integrations/supabase/client.server";
import {
  CATALOG_PAGE_SIZE,
  type BookDetail,
  type BookSummary,
  type CatalogQuery,
  type CatalogResult,
  type CategoryInfo,
  type FeaturedBook,
  type HomeData,
} from "./catalog-types";
import { HOME_BANNER_LIMIT, toHomeBanner } from "./home-banners";

export const LIST_COLS =
  "id, slug, title, cover_url, duration_seconds, rating_avg, rating_count, author_name, narrator_name, category_name" as const;
const DETAIL_COLS =
  "id, slug, title, cover_url, duration_seconds, rating_avg, rating_count, author_name, narrator_name, category_name, category_slug, synopsis, sample_url, banner_url" as const;

type ListRow = {
  id: string | null;
  slug: string | null;
  title: string | null;
  cover_url: string | null;
  duration_seconds: number | null;
  rating_avg: number | null;
  rating_count: number | null;
  author_name: string | null;
  narrator_name: string | null;
  category_name: string | null;
};

export function toSummary(r: ListRow): BookSummary {
  return {
    id: r.id ?? "",
    slug: r.slug ?? "",
    title: r.title ?? "",
    coverUrl: r.cover_url,
    authorName: r.author_name ?? "Autor desconhecido",
    narratorName: r.narrator_name ?? "",
    categoryName: r.category_name ?? "",
    durationSeconds: r.duration_seconds ?? 0,
    ratingAvg: Number(r.rating_avg ?? 0),
    ratingCount: r.rating_count ?? 0,
  };
}

async function fetchCategories(): Promise<CategoryInfo[]> {
  const { data, error } = await supabasePublic.from("categories").select("id, name, slug").order("name");
  if (error) throw new Error("Não foi possível carregar as categorias");
  return data;
}

export async function fetchHome(): Promise<HomeData> {
  const published = () => supabasePublic.from("book_listing");
  const [featuredRes, newestRes, popularRes, categories] = await Promise.all([
    published()
      .select(DETAIL_COLS)
      .eq("status", "published")
      .order("featured", { ascending: false })
      .order("published_at", { ascending: false })
      .order("id")
      .limit(1),
    published()
      .select(LIST_COLS)
      .eq("status", "published")
      .order("published_at", { ascending: false })
      .order("id")
      .limit(10),
    published()
      .select(LIST_COLS)
      .eq("status", "published")
      .order("listeners_count", { ascending: false })
      .order("rating_avg", { ascending: false })
      .order("id")
      .limit(10),
    fetchCategories(),
  ]);
  const bannersRes = await supabasePublic
    .from("home_banners")
    .select("id, layout, eyebrow, title, title_highlight, body, footnote, side_label, cover_label, button_label, button_kind, button_url, book_id, show_sample, image_path, image_width, image_height")
    .eq("active", true)
    .order("position")
    .order("id")
    .limit(HOME_BANNER_LIMIT);
  // A banner problem must not take the home page down: the default banner takes over.
  if (bannersRes.error) console.error("[home] could not load banners");
  const bannerRows = bannersRes.data ?? [];
  const bookIds = [...new Set(bannerRows.flatMap((b) => (b.book_id ? [b.book_id] : [])))];
  // Only published books may appear in a banner; a draft or removed book is treated as no book.
  const linkedRes = bookIds.length ? await published().select(DETAIL_COLS).eq("status", "published").in("id", bookIds) : null;
  if (linkedRes?.error) console.error("[home] could not load banner books");
  if (featuredRes.error || newestRes.error || popularRes.error) {
    console.error(featuredRes.error ?? newestRes.error ?? popularRes.error);
    throw new Error("Não foi possível carregar o catálogo");
  }
  const toFeatured = (r: (typeof featuredRes.data)[number]): FeaturedBook => ({ ...toSummary(r), synopsis: r.synopsis ?? "", sampleUrl: r.sample_url });
  const f = featuredRes.data[0];
  const featured = f ? toFeatured(f) : null;
  const linked = new Map((linkedRes?.data ?? []).map((r) => [r.id, toFeatured(r)]));
  return {
    banners: bannerRows.map((b) => toHomeBanner(b, (b.book_id ? linked.get(b.book_id) : null) ?? null, featured)),
    featured,
    newest: newestRes.data.map(toSummary),
    popular: popularRes.data.map(toSummary),
    categories,
  };
}

function cleanSearch(q: string): string {
  return q.replace(/[,()"\\%*]/g, " ").trim().slice(0, 60);
}

export async function searchBooks(input: CatalogQuery): Promise<CatalogResult> {
  const page = Math.max(1, Math.floor(input.pagina ?? 1));
  const from = (page - 1) * CATALOG_PAGE_SIZE;
  let query = supabasePublic.from("book_listing").select(LIST_COLS, { count: "exact" }).eq("status", "published");

  const q = input.q ? cleanSearch(input.q) : "";
  if (q) query = query.or(`title.ilike.%${q}%,author_name.ilike.%${q}%,narrator_name.ilike.%${q}%`);
  if (input.categoria) query = query.eq("category_slug", input.categoria);
  if (input.duracao === "curta") query = query.lt("duration_seconds", 3600);
  else if (input.duracao === "media") query = query.gte("duration_seconds", 3600).lte("duration_seconds", 18000);
  else if (input.duracao === "longa") query = query.gt("duration_seconds", 18000);

  switch (input.ordem) {
    case "populares":
      query = query.order("listeners_count", { ascending: false });
      break;
    case "avaliacao":
      query = query.order("rating_avg", { ascending: false });
      break;
    case "titulo":
      query = query.order("title", { ascending: true });
      break;
    case "duracao":
      query = query.order("duration_seconds", { ascending: true });
      break;
    default:
      query = query.order("published_at", { ascending: false });
  }

  const [res, categories] = await Promise.all([
    query.order("id").range(from, from + CATALOG_PAGE_SIZE - 1),
    fetchCategories(),
  ]);
  if (res.error) {
    if (res.error.code === "PGRST103") return { books: [], total: 0, page, categories };
    console.error(res.error);
    throw new Error("Não foi possível carregar o catálogo");
  }
  return { books: res.data.map(toSummary), total: res.count ?? res.data.length, page, categories };
}

export async function fetchBook(slug: string): Promise<BookDetail | null> {
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) return null;
  const { data: book, error } = await supabasePublic
    .from("book_listing")
    .select(DETAIL_COLS)
    .eq("slug", slug)
    .eq("status", "published")
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error(error);
    throw new Error("Não foi possível carregar o livro");
  }
  if (!book || !book.id) return null;

  const [chaptersRes, reviewsRes] = await Promise.all([
    supabasePublic
      .from("chapters")
      .select("id, title, position, duration_seconds, audio_path")
      .eq("book_id", book.id)
      .order("position")
      .order("id"),
    supabasePublic
      .from("reviews")
      .select("id, user_id, rating, comment, created_at")
      .eq("book_id", book.id)
      .eq("hidden", false)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  if (chaptersRes.error || reviewsRes.error) {
    console.error(chaptersRes.error ?? reviewsRes.error);
    throw new Error("Não foi possível carregar o livro");
  }

  // Names and photos of the people behind visible reviews of this book only.
  const { fetchAuthors } = await import("./profiles.server");
  const reviewers = await fetchAuthors(reviewsRes.data.map(r => r.user_id));

  return {
    ...toSummary(book),
    bannerUrl: book.banner_url,
    synopsis: book.synopsis ?? "",
    sampleUrl: book.sample_url,
    categorySlug: book.category_slug ?? "",
    chapters: chaptersRes.data.map((c) => ({
      id: c.id,
      title: c.title,
      position: c.position,
      durationSeconds: c.duration_seconds,
      audioPath: c.audio_path,
    })),
    reviews: reviewsRes.data.map((r) => ({
      id: r.id,
      userId: r.user_id,
      rating: r.rating,
      comment: r.comment,
      createdAt: r.created_at,
      authorName: reviewers.get(r.user_id)?.displayName ?? "Ouvinte",
      authorAvatar: reviewers.get(r.user_id)?.avatarUrl ?? null,
      authorUsername: reviewers.get(r.user_id)?.username ?? null,
    })),
  };
}
