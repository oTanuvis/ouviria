import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, MessageCircle, Send, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { getChapterComments } from "@/lib/profiles.functions";
import { COMMENT_MAX_LENGTH, commentErrorMessage, type CommentInfo, type CommentTarget } from "@/lib/profiles";
import { formatDate } from "@/lib/format";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

/** Asks the full-screen player to step aside, so a page opened from the comments is visible. */
export const MINIMIZE_PLAYER_EVENT = "ouviria:minimize-player";

type CommentsValue = { target: CommentTarget | null; open: (target: CommentTarget) => void; close: () => void };
const CommentsContext = createContext<CommentsValue | null>(null);

export function useComments(): CommentsValue {
  const ctx = useContext(CommentsContext);
  if (!ctx) throw new Error("useComments must be used inside CommentsProvider");
  return ctx;
}

export function CommentsProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<CommentTarget | null>(null);
  const close = useCallback(() => setTarget(null), []);
  const value = useMemo<CommentsValue>(() => ({ target, open: setTarget, close }), [target, close]);
  return <CommentsContext.Provider value={value}>{children}{target && <CommentsPanel key={target.chapterId} target={target} onClose={close}/>}</CommentsContext.Provider>;
}

function Author({ comment, onNavigate }: { comment: CommentInfo; onNavigate: () => void }) {
  const a = comment.author;
  const name = <><span className="truncate text-sm font-semibold">{a.displayName}</span>{a.username && <span className="truncate text-xs text-muted-foreground">@{a.username}</span>}</>;
  return a.username
    ? <Link to="/u/$username" params={{ username: a.username }} onClick={onNavigate} aria-label={`Ver o perfil de ${a.displayName}`} className="flex min-w-0 items-baseline gap-1.5 rounded hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">{name}</Link>
    : <span className="flex min-w-0 items-baseline gap-1.5">{name}</span>;
}

function CommentsPanel({ target, onClose }: { target: CommentTarget; onClose: () => void }) {
  const auth = useAuth(); const qc = useQueryClient(); const load = useServerFn(getChapterComments);
  const [body, setBody] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const key = useMemo(() => ["comments", target.chapterId], [target.chapterId]);
  const comments = useInfiniteQuery({
    queryKey: key,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) => load({ data: pageParam ? { chapterId: target.chapterId, before: pageParam } : { chapterId: target.chapterId } }),
    getNextPageParam: last => last.nextCursor ?? undefined,
    staleTime: 15_000,
  });
  const publish = useMutation({
    mutationFn: async () => {
      if (!auth.user) throw new Error("Entre na sua conta para comentar");
      const text = body.trim();
      if (!text) throw new Error("Escreva algo antes de comentar");
      const r = await supabase.from("chapter_comments").insert({ chapter_id: target.chapterId, book_id: target.bookId, user_id: auth.user.id, body: text });
      if (r.error) throw new Error(commentErrorMessage(r.error));
    },
    onSuccess: async () => { setBody(""); await qc.invalidateQueries({ queryKey: key }); listRef.current?.scrollTo({ top: 0 }); },
    onError: e => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const r = await supabase.from("chapter_comments").delete().eq("id", id); if (r.error) throw new Error("Não foi possível apagar o comentário"); },
    onSuccess: () => { toast.success("Comentário apagado"); void qc.invalidateQueries({ queryKey: key }); },
    onError: e => toast.error(e.message),
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    // On phones the comments cover the whole screen, so the page behind must not scroll.
    const phone = window.matchMedia("(max-width: 639px)").matches;
    const previous = document.body.style.overflow;
    if (phone) document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); if (phone) document.body.style.overflow = previous; };
  }, [onClose]);

  const leave = () => { window.dispatchEvent(new Event(MINIMIZE_PLAYER_EVENT)); onClose(); };
  const items = comments.data?.pages.flatMap(p => p.comments) ?? [];
  const total = comments.data?.pages[0]?.total ?? null;

  return <aside role="dialog" aria-label="Comentários do capítulo" data-testid="comments-panel" className="player-rise fixed inset-0 z-50 flex flex-col bg-background pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] sm:inset-auto sm:bottom-28 sm:right-4 sm:h-[min(40rem,calc(100dvh_-_9rem))] sm:w-[25rem] sm:overflow-hidden sm:rounded-2xl sm:border sm:border-border sm:bg-card sm:p-0 sm:shadow-cover">
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border px-5 py-4">
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 font-sans text-base font-bold"><MessageCircle className="size-4 shrink-0 text-primary"/>Comentários{total !== null && <span data-testid="comments-total" className="text-xs font-normal text-muted-foreground">{total}</span>}</h2>
        <p className="mt-1 truncate text-xs text-muted-foreground">Capítulo {target.position} · {target.chapterTitle} — {target.bookTitle}</p>
      </div>
      <Button variant="ghost" size="icon" aria-label="Fechar comentários" className="shrink-0 rounded-full" onClick={onClose}><X/></Button>
    </header>
    <div ref={listRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
      {comments.isLoading ? <p className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin"/>Carregando comentários…</p>
        : comments.error ? <div role="alert" className="py-10 text-center text-sm text-muted-foreground"><p>Não foi possível carregar os comentários.</p><Button variant="outline" size="sm" className="mt-3" onClick={() => void comments.refetch()}>Tentar de novo</Button></div>
        : items.length === 0 ? <div className="py-12 text-center"><MessageCircle className="mx-auto mb-3 size-8 text-primary"/><p className="text-sm font-semibold">Ninguém comentou ainda</p><p className="mt-1 text-xs text-muted-foreground">Conte o que você achou deste capítulo.</p></div>
        : <ul className="space-y-5">{items.map(c => <li key={c.id} data-testid="comment" className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <UserAvatar name={c.author.displayName} url={c.author.avatarUrl}/>
          <div className="min-w-0">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
              <Author comment={c} onNavigate={leave}/>
              <span className="flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">{formatDate(c.createdAt)}{(c.author.id === auth.user?.id || auth.isAdmin) && <button type="button" aria-label="Apagar comentário" disabled={remove.isPending} onClick={() => { if (window.confirm("Apagar este comentário?")) remove.mutate(c.id); }} className="rounded p-1 text-muted-foreground hover:text-destructive focus-visible:outline-2 focus-visible:outline-primary"><Trash2 className="size-3.5"/></button>}</span>
            </div>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-foreground/90">{c.body}</p>
          </div>
        </li>)}</ul>}
      {comments.hasNextPage && <Button variant="ghost" size="sm" className="mt-5 w-full" disabled={comments.isFetchingNextPage} onClick={() => void comments.fetchNextPage()}>{comments.isFetchingNextPage ? "Carregando…" : "Ver comentários anteriores"}</Button>}
    </div>
    <footer className="border-t border-border px-5 py-4">
      {!auth.user ? <p className="text-sm text-muted-foreground"><Link to="/auth" onClick={leave} className="font-semibold text-primary">Entre na sua conta</Link> para comentar neste capítulo.</p>
        : auth.isBlocked ? <p className="text-sm text-muted-foreground">Sua conta está bloqueada e não pode comentar.</p>
        : <form className="space-y-2" onSubmit={e => { e.preventDefault(); publish.mutate(); }}>
          <Textarea aria-label="Seu comentário" placeholder="O que você achou deste capítulo?" value={body} onChange={e => setBody(e.target.value)} maxLength={COMMENT_MAX_LENGTH} rows={2} className="max-h-40 min-h-16 resize-none"/>
          <div className="flex items-center justify-between gap-3"><span className="text-[10px] tabular-nums text-muted-foreground">{body.length}/{COMMENT_MAX_LENGTH}</span><Button size="sm" className="rounded-full px-5" disabled={publish.isPending || !body.trim()}>{publish.isPending ? <Loader2 className="animate-spin"/> : <Send/>}Comentar</Button></div>
        </form>}
    </footer>
  </aside>;
}
