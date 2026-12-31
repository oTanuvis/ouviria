import { supabasePublic } from "@/integrations/supabase/client.server";
import {
  CATALOG_PAGE_SIZE,
  type BookDetail,
  type BookSummary,
  type CatalogQuery,
  type CatalogResult,
  type CategoryInfo,
  type HomeData,
} from "./catalog-types";

const LIST_COLS =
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

function toSummary(r: ListRow): BookSummary {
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
  if (featuredRes.error || newestRes.error || popularRes.error) {
    console.error(featuredRes.error ?? newestRes.error ?? popularRes.error);
    throw new Error("Não foi possível carregar o catálogo");
  }
  const f = featuredRes.data[0];
  return {
    featured: f ? { ...toSummary(f), synopsis: f.synopsis ?? "", sampleUrl: f.sample_url } : null,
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

  // Preserve the names on deliberately public reviews without exposing the profile
  // directory or private photos. IDs come only from visible reviews of this book.
  const reviewerNames = new Map<string, string>();
  const reviewerIds = [...new Set(reviewsRes.data.map(r => r.user_id))];
  if (reviewerIds.length) {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const names = await supabaseAdmin.from("profiles").select("id, display_name").in("id", reviewerIds);
    if (names.error) throw new Error("Não foi possível carregar as avaliações");
    for (const name of names.data) reviewerNames.set(name.id, name.display_name);
  }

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
      authorName: reviewerNames.get(r.user_id) || "Ouvinte",
      authorAvatar: null,
    })),
  };
}
