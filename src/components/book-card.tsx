import { Link } from "@tanstack/react-router";
import { Star, Headphones, BookOpen } from "lucide-react";
import type { BookSummary } from "@/lib/catalog-types";
import { formatDuration } from "@/lib/format";
export function BookCover({ book, priority = false, className = "" }: { book: Pick<BookSummary, "title" | "coverUrl">; priority?: boolean; className?: string }) {
  return <div className={`relative aspect-square overflow-hidden rounded-xl bg-secondary ${className}`}>
    {book.coverUrl ? <img src={book.coverUrl} alt={`Capa de ${book.title}`} width={800} height={800} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : "auto"} className="size-full object-cover"/> : <div className="flex size-full items-center justify-center"><BookOpen className="size-12 text-primary"/></div>}
  </div>;
}
export function BookCard({ book }: { book: BookSummary }) {
  return <Link to="/livro/$slug" params={{ slug: book.slug }} className="group block min-w-0 rounded-xl focus-visible:outline-2 focus-visible:outline-primary">
    <div className="relative"><BookCover book={book} className="transition-transform duration-300 group-hover:-translate-y-1"/><span className="absolute bottom-2.5 left-2.5 rounded-full border border-foreground/10 bg-background/85 px-2.5 py-1 text-[10px] font-semibold backdrop-blur">{book.categoryName}</span></div>
    <h3 className="mt-3 truncate font-sans text-sm font-bold tracking-normal group-hover:text-primary">{book.title}</h3>
    <p className="mt-1 truncate text-xs text-muted-foreground">{book.authorName}</p>
    <div className="mt-2 flex items-center gap-1.5 text-[11px] text-muted-foreground"><Headphones className="size-3"/><span>{formatDuration(book.durationSeconds)}</span><span className="mx-1 text-border">|</span><Star className="size-3 fill-star text-star"/><span>{book.ratingCount ? book.ratingAvg.toFixed(1).replace(".", ",") : "Novo"}</span></div>
  </Link>;
}
