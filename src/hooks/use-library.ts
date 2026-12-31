import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./use-auth";
import type { BookSummary } from "@/lib/catalog-types";
import type { SavedBook, SavedChapter } from "@/lib/listening";
export type LibraryItem = { book: BookSummary; position: number; completed: boolean; chapterId: string | null; updatedAt: string; progressPercent: number };
export function useLibrary() {
  const { user } = useAuth();
  return useQuery({ queryKey: ["me", "library", user?.id], enabled: !!user, queryFn: async () => {
    const id = user?.id ?? "";
    const [progress, fav] = await Promise.all([
      supabase.from("progress").select("book_id, chapter_id, position_seconds, completed, updated_at").eq("user_id", id).order("updated_at", { ascending: false }).limit(100),
      supabase.from("favorites").select("book_id").eq("user_id", id).order("created_at", { ascending: false }).limit(100),
    ]);
    if (progress.error || fav.error) throw new Error("Não foi possível carregar sua biblioteca");
    const ids = [...new Set([...progress.data.map(p => p.book_id), ...fav.data.map(f => f.book_id)])];
    if (!ids.length) return { progress: [] as LibraryItem[], favorites: [] as BookSummary[] };
    const [books, chapters] = await Promise.all([
      supabase.from("book_listing").select("id, slug, title, cover_url, author_name, narrator_name, category_name, duration_seconds, rating_avg, rating_count").in("id", ids).eq("status", "published"),
      supabase.from("chapters").select("id, book_id, position, duration_seconds").in("book_id", ids).order("position"),
    ]);
    if (books.error || chapters.error) throw new Error("Não foi possível carregar sua biblioteca");
    const summaries = new Map(books.data.map(b => [b.id, { id: b.id ?? "", slug: b.slug ?? "", title: b.title ?? "", coverUrl: b.cover_url, authorName: b.author_name ?? "", narratorName: b.narrator_name ?? "", categoryName: b.category_name ?? "", durationSeconds: b.duration_seconds ?? 0, ratingAvg: Number(b.rating_avg ?? 0), ratingCount: b.rating_count ?? 0 } satisfies BookSummary]));
    const items: LibraryItem[] = [];
    for (const p of progress.data) {
      const book = summaries.get(p.book_id); if (!book) continue;
      const current = chapters.data.find(c => c.id === p.chapter_id);
      const before = chapters.data.filter(c => c.book_id === p.book_id && c.position < (current?.position ?? 0)).reduce((sum, c) => sum + c.duration_seconds, 0);
      items.push({ book, position: p.position_seconds, completed: p.completed, chapterId: p.chapter_id, updatedAt: p.updated_at, progressPercent: p.completed ? 100 : Math.min(99, Math.round((before + p.position_seconds) / Math.max(1, book.durationSeconds) * 100)) });
    }
    return { progress: items, favorites: fav.data.flatMap(f => { const b = summaries.get(f.book_id); return b ? [b] : []; }) };
  }});
}

/** Where this listener stopped in each chapter of a book, keyed by chapter. */
export function useChapterProgress(bookId: string | undefined) {
  const { user } = useAuth();
  return useQuery({ queryKey: ["me", "chapters", bookId, user?.id], enabled: !!user && !!bookId, staleTime: 15_000, queryFn: async () => {
    const result = await supabase.from("chapter_progress").select("chapter_id, position_seconds, completed").eq("user_id", user?.id ?? "").eq("book_id", bookId ?? "").limit(500);
    if (result.error) throw new Error("Não foi possível carregar seus capítulos");
    return new Map(result.data.map(r => [r.chapter_id, { position: r.position_seconds, completed: r.completed } satisfies SavedChapter]));
  }});
}

/** The chapter and second where this listener last stopped in a book; null when never played. */
export function useBookProgress(bookId: string | undefined) {
  const { user } = useAuth();
  return useQuery({ queryKey: ["me", "library", "book", bookId, user?.id], enabled: !!user && !!bookId, staleTime: 15_000, queryFn: async () => {
    const result = await supabase.from("progress").select("chapter_id, position_seconds, completed").eq("user_id", user?.id ?? "").eq("book_id", bookId ?? "").maybeSingle();
    if (result.error) throw new Error("Não foi possível carregar seu progresso");
    return result.data ? { chapterId: result.data.chapter_id, position: result.data.position_seconds, completed: result.data.completed } satisfies SavedBook : null;
  }});
}
