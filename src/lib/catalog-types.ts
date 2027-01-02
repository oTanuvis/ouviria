import { z } from "zod";
import type { HomeBanner } from "./home-banners";

export type BookSummary = {
  id: string;
  slug: string;
  title: string;
  coverUrl: string | null;
  authorName: string;
  narratorName: string;
  categoryName: string;
  durationSeconds: number;
  ratingAvg: number;
  ratingCount: number;
};

export type ChapterInfo = {
  id: string;
  title: string;
  position: number;
  durationSeconds: number;
  audioPath: string | null;
};

export type ReviewInfo = {
  id: string;
  userId: string;
  rating: number;
  comment: string;
  createdAt: string;
  authorName: string;
  authorAvatar: string | null;
  authorUsername: string | null;
};

export type BookDetail = BookSummary & {
  /** Optional wide image for the book page; the cover is the fallback. */
  bannerUrl: string | null;
  synopsis: string;
  sampleUrl: string | null;
  categorySlug: string;
  chapters: ChapterInfo[];
  reviews: ReviewInfo[];
};

export type FeaturedBook = BookSummary & { synopsis: string; sampleUrl: string | null };

export type CategoryInfo = { id: string; name: string; slug: string };

export type HomeData = {
  /** Banners on air, in the order set in the panel; empty means the default banner. */
  banners: HomeBanner[];
  featured: FeaturedBook | null;
  newest: BookSummary[];
  popular: BookSummary[];
  categories: CategoryInfo[];
};

export const CATALOG_PAGE_SIZE = 12;

export const catalogQuerySchema = z.object({
  q: z.string().optional(),
  categoria: z.string().optional(),
  duracao: z.string().optional(),
  ordem: z.string().optional(),
  pagina: z.number().optional(),
});
export type CatalogQuery = z.infer<typeof catalogQuerySchema>;

export type CatalogResult = { books: BookSummary[]; total: number; page: number; categories: CategoryInfo[] };

export const SORT_OPTIONS = [
  { value: "recentes", label: "Mais recentes" },
  { value: "populares", label: "Mais populares" },
  { value: "avaliacao", label: "Melhor avaliados" },
  { value: "titulo", label: "Título (A–Z)" },
  { value: "duracao", label: "Mais curtos" },
] as const;

export const DURATION_OPTIONS = [
  { value: "curta", label: "Até 1 hora" },
  { value: "media", label: "De 1 a 5 horas" },
  { value: "longa", label: "Mais de 5 horas" },
] as const;
