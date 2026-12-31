import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { Headphones, Play, Heart, Star, Clock3, Mic2, Bookmark, Trash2, ArrowLeft, Check, BookOpen, PenLine, RotateCcw, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { getBook } from "@/lib/catalog.functions";
import { pageMeta } from "@/lib/meta";
import { formatDuration, formatClock, formatDate } from "@/lib/format";
import { useAuth } from "@/hooks/use-auth";
import { usePlayer } from "@/components/player/player-provider";
import { supabase } from "@/integrations/supabase/client";
import { SponsorBanner } from "@/components/sponsor-banner";
import { useComments } from "@/components/comments/comments-panel";
import { UserAvatar } from "@/components/user-avatar";
import { useBookProgress, useChapterProgress } from "@/hooks/use-library";
import { listenIntent, resumePosition } from "@/lib/listening";
import { PageError, PageNotFound } from "@/components/page-state";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const options = (slug: string) => queryOptions({ queryKey: ["book", slug], queryFn: async () => { const book = await getBook({ data: { slug } }); if (!book) throw notFound(); return book; }, staleTime: 30_000 });

export const Route = createFileRoute("/livro/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(options(params.slug)),
  head: ({ loaderData }) => pageMeta(loaderData?.title ?? "Audiolivro", loaderData?.synopsis ?? "Descubra sua próxima história na Ouviria."),
  component: Book,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

/** One line on phones; a labelled cell of the facts strip on wide screens. */
function Fact({ icon, label, labelOnPhone = false, children }: { icon: ReactNode; label: string; labelOnPhone?: boolean; children: ReactNode }) {
  return <div className="flex min-w-0 items-center gap-2 lg:flex-col lg:items-start lg:gap-1.5 lg:px-6 lg:py-4">
    <dt className="flex shrink-0 items-center gap-2 text-muted-foreground lg:text-[10px] lg:font-bold lg:uppercase lg:tracking-[.18em] [&_svg]:size-3.5 [&_svg]:text-primary">{icon}<span className={labelOnPhone ? "" : "sr-only lg:not-sr-only"}>{label}</span></dt>
    <dd className="min-w-0 truncate lg:max-w-full lg:text-[15px] lg:font-semibold">{children}</dd>
  </div>;
}

function Book() {
  const { slug } = Route.useParams();
  const { data: book } = useSuspenseQuery(options(slug));
  const auth = useAuth(); const p = usePlayer(); const qc = useQueryClient(); const comments = useComments();
  const [rating, setRating] = useState(5); const [comment, setComment] = useState("");
  const chapterProgress = useChapterProgress(auth.user ? book.id : undefined);
  const bookProgress = useBookProgress(auth.user ? book.id : undefined);
  const favorite = useQuery({ queryKey: ["me", "favorite", book.id, auth.user?.id], enabled: !!auth.user, queryFn: async () => { const r = await supabase.from("favorites").select("book_id").eq("user_id", auth.user!.id).eq("book_id", book.id).maybeSingle(); if (r.error) throw r.error; return !!r.data; } });
  const bookmarks = useQuery({ queryKey: ["me", "bookmarks", book.id, auth.user?.id], enabled: !!auth.user, queryFn: async () => { const r = await supabase.from("bookmarks").select("id, chapter_id, position_seconds, note").eq("book_id", book.id).eq("user_id", auth.user!.id).order("created_at", { ascending: false }).limit(100); if (r.error) throw r.error; return r.data; } });
  const toggleFavorite = useMutation({ mutationFn: async () => { if (!auth.user) throw new Error("Entre para salvar seus favoritos"); const r = favorite.data ? await supabase.from("favorites").delete().eq("user_id", auth.user.id).eq("book_id", book.id) : await supabase.from("favorites").insert({ user_id: auth.user.id, book_id: book.id }); if (r.error) throw new Error("Não foi possível salvar o favorito"); }, onSuccess: () => { void qc.invalidateQueries({ queryKey: ["me"] }); toast.success(favorite.data ? "Removido dos favoritos" : "Salvo nos favoritos"); }, onError: e => toast.error(e.message) });
  const review = useMutation({ mutationFn: async () => { if (!auth.user) throw new Error("Entre para avaliar"); const own = book.reviews.find(r => r.userId === auth.user?.id); const r = own ? await supabase.from("reviews").update({ rating, comment, updated_at: new Date().toISOString() }).eq("id", own.id) : await supabase.from("reviews").insert({ user_id: auth.user.id, book_id: book.id, rating, comment }); if (r.error) throw new Error("Não foi possível salvar sua avaliação"); }, onSuccess: () => { toast.success("Sua avaliação foi salva"); setComment(""); void qc.invalidateQueries({ queryKey: ["book", slug] }); void qc.invalidateQueries({ queryKey: ["catalog"] }); void qc.invalidateQueries({ queryKey: ["home"] }); }, onError: e => toast.error(e.message) });
  const deleteBookmark = useMutation({ mutationFn: async (id: string) => { const r = await supabase.from("bookmarks").delete().eq("id", id); if (r.error) throw r.error; }, onSuccess: () => void qc.invalidateQueries({ queryKey: ["me", "bookmarks"] }) });

  // The banner is the book's own image; without one, its cover fills the same place.
  const backdrop = book.bannerUrl ?? book.coverUrl;
  const saved = bookProgress.data;
  const intent = auth.user ? listenIntent(saved, book.chapters[0]?.id) : "start";
  const stoppedAt = intent === "continue" ? book.chapters.find(c => c.id === saved?.chapterId) ?? book.chapters[0] : undefined;
  const heardBefore = stoppedAt ? book.chapters.filter(c => c.position < stoppedAt.position).reduce((sum, c) => sum + c.durationSeconds, 0) : 0;
  const percent = stoppedAt && saved ? Math.min(99, Math.round((heardBefore + saved.position) / Math.max(1, book.durationSeconds) * 100)) : 0;
  const ratingText = book.ratingCount ? `${book.ratingAvg.toFixed(1).replace(".", ",")} (${book.ratingCount} ${book.ratingCount === 1 ? "avaliação" : "avaliações"})` : "Ainda sem avaliações";

  return <>
    <section data-testid="book-hero" className="relative isolate -mt-7 [--hero:min(100vw,56svh)]">
      <div aria-hidden="true" className="absolute left-1/2 top-0 -z-10 h-(--hero) w-screen -translate-x-1/2 overflow-hidden bg-card bg-hero lg:h-full">
        {backdrop && <img data-testid="book-banner" data-source={book.bannerUrl ? "banner" : "cover"} src={backdrop} alt="" width={1920} height={1080} fetchPriority="high" className={`size-full object-cover ${book.bannerUrl ? "" : "lg:scale-110 lg:blur-2xl"}`}/>}
        <div className="book-hero-veil"/>
      </div>
      <Link to="/catalogo" className="absolute left-0 top-4 z-10 inline-flex items-center gap-2 rounded-full border border-foreground/10 bg-background/60 px-3.5 py-2 text-xs font-semibold backdrop-blur-md hover:text-primary lg:top-6"><ArrowLeft className="size-3.5"/>Catálogo</Link>
      <div className="player-rise pt-[calc(var(--hero)_-_5.5rem)] lg:grid lg:min-h-[540px] lg:grid-cols-[240px_minmax(0,1fr)] lg:items-end lg:gap-10 lg:pb-2 lg:pt-28 xl:grid-cols-[270px_minmax(0,1fr)] xl:gap-12">
        <div className="hidden lg:block">
          <div className="aspect-square overflow-hidden rounded-2xl bg-secondary shadow-cover ring-1 ring-foreground/10">
            {book.coverUrl ? <img src={book.coverUrl} alt={`Capa de ${book.title}`} width={800} height={800} loading="lazy" className="size-full object-cover"/> : <div className="flex size-full items-center justify-center"><BookOpen className="size-12 text-primary"/></div>}
          </div>
        </div>
        <div className="flex min-w-0 flex-col">
          <h1 className="order-1 text-balance text-4xl leading-[1.08] sm:text-5xl lg:order-2 lg:text-6xl">{book.title}</h1>
          <div className="order-2 mt-4 flex flex-wrap items-center gap-2 lg:order-1 lg:mb-4 lg:mt-0">
            {book.categoryName && <Link to="/catalogo" search={{ categoria: book.categorySlug }} className="rounded-full border border-primary/25 bg-primary/10 px-3 py-1 text-[11px] font-semibold text-primary backdrop-blur-md">{book.categoryName}</Link>}
            <span className="rounded-full border border-foreground/10 bg-foreground/5 px-3 py-1 text-[11px] font-semibold text-muted-foreground backdrop-blur-md">Audiolivro completo</span>
          </div>
          {book.sampleUrl && <Button variant="outline" className="order-3 mt-5 h-11 self-start rounded-full bg-background/40 px-5 backdrop-blur-md lg:hidden" onClick={() => void p.playSample(book, book.sampleUrl!)}><Play/>Ouvir amostra</Button>}
          <dl className="order-4 mt-6 flex flex-col gap-2.5 text-sm lg:order-6 lg:mt-8 lg:grid lg:grid-cols-4 lg:gap-0 lg:divide-x lg:divide-foreground/10 lg:rounded-2xl lg:border lg:border-foreground/10 lg:bg-card/60 lg:backdrop-blur-md">
            <Fact icon={<Clock3/>} label="Duração">{formatDuration(book.durationSeconds)}<span className="font-normal text-muted-foreground"> · {book.chapters.length} {book.chapters.length === 1 ? "capítulo" : "capítulos"}</span></Fact>
            <Fact icon={<Star className="fill-star text-star!"/>} label="Avaliação">{ratingText}</Fact>
            <Fact icon={<PenLine/>} label="Escrito por" labelOnPhone>{book.authorName}</Fact>
            <Fact icon={<Mic2/>} label="Narrado por" labelOnPhone>{book.narratorName || "Narração Ouviria"}</Fact>
          </dl>
          <div className="order-5 mt-7 flex items-center gap-3 lg:order-3">
            {auth.user
              ? <Button size="lg" className="h-13 min-w-0 flex-1 rounded-full px-8 text-sm font-bold shadow-glow lg:flex-none" disabled={p.busy || auth.isBlocked} onClick={() => void p.playBook(book)}>{intent === "again" ? <RotateCcw/> : <Headphones/>}{intent === "continue" ? "Continuar ouvindo" : intent === "again" ? "Ouvir novamente" : "Começar a ouvir"}</Button>
              : <Button asChild size="lg" className="h-13 min-w-0 flex-1 rounded-full px-8 text-sm font-bold shadow-glow lg:flex-none"><Link to="/auth"><Headphones/>Entrar para ouvir</Link></Button>}
            {book.sampleUrl && <Button variant="outline" size="lg" className="hidden h-13 rounded-full bg-background/40 px-6 backdrop-blur-md lg:inline-flex" onClick={() => void p.playSample(book, book.sampleUrl!)}><Play/>Ouvir amostra</Button>}
            <Button variant="outline" size="icon-lg" className={`size-13 shrink-0 rounded-full bg-background/40 backdrop-blur-md ${favorite.data ? "text-primary" : ""}`} aria-label={favorite.data ? "Remover dos favoritos" : "Salvar nos favoritos"} disabled={toggleFavorite.isPending} onClick={() => toggleFavorite.mutate()}><Heart className={favorite.data ? "fill-current" : ""}/></Button>
          </div>
          {stoppedAt && saved && <div data-testid="book-resume" className="order-5 mt-4 max-w-md lg:order-4">
            <p className="text-xs text-muted-foreground">Você parou no <span className="text-foreground">capítulo {stoppedAt.position}</span> em {formatClock(saved.position)} · {percent}% do livro</p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-foreground/10"><div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }}/></div>
          </div>}
        </div>
      </div>
    </section>

    <SponsorBanner placement="book" className="mt-10"/>

    <div className="mt-12 grid gap-12 lg:mt-14 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:gap-14">
      <div className="min-w-0 space-y-12">
        <section>
          <p className="text-[10px] font-bold uppercase tracking-[.22em] text-primary">Sinopse</p>
          <h2 className="mt-2 text-2xl sm:text-3xl">Sobre esta história</h2>
          <p className="mt-5 whitespace-pre-line text-[15px] leading-8 text-muted-foreground">{book.synopsis || "A sinopse desta história ainda está sendo preparada."}</p>
        </section>
        <section>
          <h2 className="mb-4 text-2xl sm:text-3xl">Capítulos <span className="ml-2 font-sans text-sm text-muted-foreground">{book.chapters.length}</span></h2>
          {book.chapters.length > 0 && <div className="overflow-hidden rounded-2xl border border-border bg-card/40">{book.chapters.map(c => {
            const savedChapter = chapterProgress.data?.get(c.id); const at = resumePosition(savedChapter, c.durationSeconds); const playingNow = p.chapter?.id === c.id && !p.isSample;
            return <div key={c.id} data-testid={`chapter-${c.id}`} className={`grid grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-2 border-b border-border px-4 py-4 last:border-0 sm:gap-4 sm:px-5 ${playingNow ? "bg-primary/5" : ""}`}>
              <span className="text-xs tabular-nums text-muted-foreground">{String(c.position).padStart(2, "0")}</span>
              <div className="min-w-0"><h3 className="truncate font-sans text-sm">{c.title}</h3>{savedChapter?.completed ? <p className="mt-1 flex items-center gap-1 text-[11px] text-primary"><Check className="size-3"/>Concluído</p> : at > 0 ? <><p className="mt-1 text-[11px] text-primary">Você parou em {formatClock(at)}</p><div className="mt-2 h-1 overflow-hidden rounded-full bg-secondary"><div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, at / Math.max(1, c.durationSeconds) * 100)}%` }}/></div></> : null}</div>
              <span className="text-xs tabular-nums text-muted-foreground">{formatClock(c.durationSeconds)}</span>
              <div className="flex items-center"><Button variant="ghost" size="icon" aria-label={`Comentários do capítulo ${c.position}`} onClick={() => comments.open({ chapterId: c.id, bookId: book.id, bookTitle: book.title, chapterTitle: c.title, position: c.position })}><MessageCircle className="text-muted-foreground"/></Button>{auth.user && <Button variant="ghost" size="icon" aria-label={`Ouvir capítulo ${c.position}`} disabled={p.busy || auth.isBlocked} onClick={() => void p.playBook(book, c.id)}><Play className="text-primary"/></Button>}</div>
            </div>;
          })}</div>}
          {book.chapters.length === 0 && <p className="text-sm text-muted-foreground">Capítulos em preparação.</p>}
        </section>
        {(bookmarks.data?.length ?? 0) > 0 && <section>
          <h2 className="mb-4 text-2xl sm:text-3xl">Seus marcadores</h2>
          <div className="space-y-3">{bookmarks.data?.map(m => <div key={m.id} className="flex items-center gap-3 rounded-xl bg-card p-4"><Bookmark className="size-4 shrink-0 text-primary"/><button className="min-w-0 flex-1 text-left" onClick={() => void p.playBook(book, m.chapter_id, m.position_seconds)}><p className="text-xs">{book.chapters.find(c => c.id === m.chapter_id)?.title} · {formatClock(m.position_seconds)}</p><p className="mt-1 text-sm text-muted-foreground">{m.note || "Sem anotação"}</p></button><Button variant="ghost" size="icon" aria-label="Excluir marcador" onClick={() => deleteBookmark.mutate(m.id)}><Trash2/></Button></div>)}</div>
        </section>}
      </div>
      <section className="min-w-0">
        <h2 className="mb-4 text-2xl sm:text-3xl">O que os ouvintes dizem</h2>
        {auth.user ? <form className="mb-6 space-y-3 rounded-2xl border border-border bg-card p-5" onSubmit={e => { e.preventDefault(); review.mutate(); }}><p className="text-xs font-semibold">Sua avaliação</p><div className="flex gap-1">{[1, 2, 3, 4, 5].map(n => <button type="button" key={n} aria-label={`${n} ${n === 1 ? "estrela" : "estrelas"}`} onClick={() => setRating(n)} className="rounded p-1 focus-visible:outline-2 focus-visible:outline-primary"><Star className={`size-6 text-star ${n <= rating ? "fill-star" : ""}`}/></button>)}</div><Textarea aria-label="Seu comentário" placeholder="O que achou desta história?" value={comment} onChange={e => setComment(e.target.value)} maxLength={2000}/><Button size="sm" disabled={review.isPending || auth.isBlocked}>Publicar avaliação</Button></form> : <p className="mb-6 rounded-2xl bg-card p-5 text-sm text-muted-foreground"><Link to="/auth" className="text-primary">Entre na sua conta</Link> para avaliar e comentar.</p>}
        {book.reviews.length ? book.reviews.map(r => <article key={r.id} className="mb-5 border-b border-border pb-5"><div className="flex items-center justify-between gap-2">{r.authorUsername ? <Link to="/u/$username" params={{ username: r.authorUsername }} className="flex min-w-0 items-center gap-2 text-xs font-semibold hover:text-primary"><UserAvatar name={r.authorName} url={r.authorAvatar} className="size-6 text-[10px]"/><span className="truncate">{r.authorName}</span></Link> : <span className="text-xs font-semibold">{r.authorName}</span>}<span className="text-[10px] text-muted-foreground">{formatDate(r.createdAt)}</span></div><div className="my-2 flex gap-0.5">{[1, 2, 3, 4, 5].map(n => <Star key={n} className={`size-3 text-star ${n <= r.rating ? "fill-star" : ""}`}/>)}</div><p className="text-sm leading-6 text-muted-foreground">{r.comment || "Avaliação sem comentário."}</p></article>) : <p className="text-sm text-muted-foreground">Seja o primeiro a avaliar esta história.</p>}
      </section>
    </div>
  </>;
}
