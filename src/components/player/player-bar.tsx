import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Play, Pause, RotateCcw, RotateCw, ListMusic, Moon, BookmarkPlus, Volume2, X, Loader2, ChevronDown, ChevronUp, Sparkles, SkipBack, SkipForward, Check, BookOpen, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { usePlayer } from "./player-provider";
import { Atmosphere, CharacterPortrait, CharacterThumb } from "./atmosphere";
import { useAuth } from "@/hooks/use-auth";
import { useChapterProgress } from "@/hooks/use-library";
import { resumePosition } from "@/lib/listening";
import { supabase } from "@/integrations/supabase/client";
import { formatClock, PLAYBACK_RATES, SKIP_SECONDS } from "@/lib/format";
import { SponsorBanner } from "@/components/sponsor-banner";
import { MINIMIZE_PLAYER_EVENT, useComments } from "@/components/comments/comments-panel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
type Panel = "chapters" | "timer" | "bookmark" | null;
const fill = (value: number, max: number) => ({ "--progress": `${Math.min(100, Math.max(0, value / Math.max(max, 0.001) * 100))}%` }) as CSSProperties;
function Cover({ url, className }: { url: string | null; className: string }) {
  return url ? <img src={url} alt="Capa do audiolivro" width={400} height={400} className={`object-cover ${className}`}/> : <span className={`flex items-center justify-center bg-secondary ${className}`}><BookOpen className="size-1/3 text-primary"/></span>;
}
function Skip({ back = false }: { back?: boolean }) {
  const p = usePlayer();
  return <Button variant="ghost" size="icon-lg" aria-label={back ? "Voltar 15 segundos" : "Avançar 15 segundos"} onClick={() => p.seek(p.time + (back ? -SKIP_SECONDS : SKIP_SECONDS))} className="relative rounded-full [&_svg]:size-6">{back ? <RotateCcw/> : <RotateCw/>}<span className="absolute text-[8px] font-bold">15</span></Button>;
}
function PlayButton({ large = false }: { large?: boolean }) {
  const p = usePlayer();
  return <Button aria-label={p.playing ? "Pausar" : "Reproduzir"} size="icon-lg" onClick={p.toggle} disabled={p.busy} className={`shrink-0 rounded-full ${large ? "size-16 shadow-glow [&_svg]:size-7" : "size-11 [&_svg]:size-5"}`}>{p.busy ? <Loader2 className="animate-spin"/> : p.playing ? <Pause className="fill-current"/> : <Play className="translate-x-px fill-current"/>}</Button>;
}
function Speed({ className = "" }: { className?: string }) {
  const p = usePlayer();
  return <Select value={String(p.rate)} onValueChange={v => p.setRate(Number(v))}><SelectTrigger aria-label="Velocidade do áudio" className={`h-9 w-[4.5rem] rounded-full border-foreground/10 bg-foreground/5 text-xs font-semibold ${className}`}><SelectValue/></SelectTrigger><SelectContent>{PLAYBACK_RATES.map(r => <SelectItem key={r} value={String(r)}>{r}x</SelectItem>)}</SelectContent></Select>;
}
function Tool({ label, text, active = false, disabled = false, onClick, children }: { label: string; text: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} disabled={disabled} onClick={onClick} className={`flex min-w-0 flex-col items-center gap-1.5 rounded-2xl px-0.5 py-2.5 text-[10px] font-semibold transition-colors hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-40 [&_svg]:size-5 ${active ? "text-primary" : "text-muted-foreground"}`}>{children}<span className="max-w-full truncate">{text}</span></button>;
}
export function PlayerBar() {
  const p = usePlayer(); const { user } = useAuth(); const qc = useQueryClient(); const comments = useComments();
  const [panel, setPanel] = useState<Panel>(null);
  const [expanded, setExpanded] = useState(false);
  const [animations, setAnimations] = useState(true);
  const [note, setNote] = useState("");
  const saved = useChapterProgress(p.isSample ? undefined : p.book?.id);
  const saveBookmark = useMutation({ mutationFn: async () => {
    if (!user || !p.book || !p.chapter) throw new Error("Abra um capítulo para marcar");
    const res = await supabase.from("bookmarks").insert({ user_id: user.id, book_id: p.book.id, chapter_id: p.chapter.id, position_seconds: p.time, note });
    if (res.error) throw new Error("Não foi possível salvar o marcador");
  }, onSuccess: () => { toast.success("Marcador salvo"); setPanel(null); setNote(""); void qc.invalidateQueries({ queryKey: ["me", "bookmarks"] }); }, onError: e => toast.error(e.message) });
  const open = expanded && !!p.book;
  useEffect(() => {
    const minimize = () => setExpanded(false);
    window.addEventListener(MINIMIZE_PLAYER_EVENT, minimize);
    return () => window.removeEventListener(MINIMIZE_PLAYER_EVENT, minimize);
  }, []);
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow; document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !document.querySelector('[role="dialog"]')) setExpanded(false); };
    window.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = previous; window.removeEventListener("keydown", onKey); };
  }, [open]);
  if (!p.book) return null;
  const book = p.book; const chapters = book.chapters; const index = chapters.findIndex(c => c.id === p.chapter?.id);
  const previousChapter = index > 0 ? chapters[index - 1] : undefined; const nextChapter = index >= 0 ? chapters[index + 1] : undefined;
  const subtitle = p.isSample ? "Amostra gratuita" : p.chapter ? `Capítulo ${p.chapter.position} · ${p.chapter.title}` : "";
  const close = () => { setExpanded(false); setPanel(null); comments.close(); p.close(); };
  const chapter = p.isSample ? null : p.chapter;
  const openComments = () => { if (chapter) comments.open({ chapterId: chapter.id, bookId: book.id, bookTitle: book.title, chapterTitle: chapter.title, position: chapter.position }); };
  const seek = (className: string) => <input aria-label="Progresso do áudio" type="range" min={0} max={p.duration || 1} step={.1} value={Math.min(p.time, p.duration || 1)} onChange={e => p.seek(Number(e.target.value))} style={fill(p.time, p.duration || 1)} className={`player-range ${className}`}/>;
  return <>
    {open ? <aside aria-label="Player de áudio" className="fixed inset-0 z-40 isolate overflow-y-auto overflow-x-hidden bg-background">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        {book.coverUrl && <div className="player-backdrop" style={{ backgroundImage: `url("${book.coverUrl}")` }}/>}
        <div className="player-veil"/>
        <Atmosphere environment={p.activeEnvironment} paused={!animations || !p.playing}/>
      </div>
      <div className="player-rise relative z-10 mx-auto flex min-h-dvh w-full max-w-xl flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-8">
        <header className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
          <Button variant="ghost" size="icon-lg" aria-label="Minimizar player" className="rounded-full bg-foreground/5" onClick={() => setExpanded(false)}><ChevronDown/></Button>
          <div className="min-w-0 text-center"><p className="text-[10px] font-bold uppercase tracking-[.22em] text-primary">{p.isSample ? "Amostra gratuita" : "Tocando agora"}</p><Link to="/livro/$slug" params={{ slug: book.slug }} onClick={() => setExpanded(false)} className="mt-1 block truncate text-xs text-muted-foreground hover:text-foreground">{book.title}</Link></div>
          <Button variant="ghost" size="icon-lg" aria-label="Fechar player" className="rounded-full bg-foreground/5" onClick={close}><X/></Button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center py-4 sm:py-6">
          {p.activeCharacter ? <CharacterPortrait character={p.activeCharacter}/> : <Cover url={book.coverUrl} className="size-[min(30dvh,20rem)] sm:size-[min(40dvh,20rem)] rounded-3xl shadow-cover ring-1 ring-foreground/10"/>}
        </div>
        <div className="space-y-4 sm:space-y-5">
          <div className="min-w-0 text-center"><h2 className="truncate text-2xl sm:text-3xl">{p.isSample ? book.title : p.chapter?.title ?? book.title}</h2><p className="mt-1.5 truncate text-sm text-muted-foreground">{p.isSample ? book.authorName : `Capítulo ${p.chapter?.position ?? 1} de ${chapters.length} · ${book.authorName}`}</p>{p.activeEnvironment && <p data-testid="scene-name" className="mx-auto mt-3 inline-flex max-w-full items-center gap-1.5 rounded-full border border-foreground/10 bg-foreground/5 px-3 py-1 text-[11px] text-muted-foreground"><Sparkles className="size-3 shrink-0 text-primary"/><span className="truncate">{p.activeEnvironment.name}</span></p>}</div>
          <div>{seek("w-full")}<div className="mt-1 flex justify-between text-[11px] tabular-nums text-muted-foreground"><span>{formatClock(p.time)}</span><span>{formatClock(p.duration)}</span></div></div>
          <div className="flex items-center justify-between gap-1 sm:justify-center sm:gap-6">
            <Button variant="ghost" size="icon-lg" aria-label="Capítulo anterior" disabled={!previousChapter || p.busy} onClick={() => previousChapter && p.selectChapter(previousChapter.id)} className="rounded-full [&_svg]:size-5"><SkipBack className="fill-current"/></Button>
            <Skip back/><PlayButton large/><Skip/>
            <Button variant="ghost" size="icon-lg" aria-label="Próximo capítulo" disabled={!nextChapter || p.busy} onClick={() => nextChapter && p.selectChapter(nextChapter.id)} className="rounded-full [&_svg]:size-5"><SkipForward className="fill-current"/></Button>
          </div>
          <div className="grid grid-cols-6 items-center gap-0.5 rounded-3xl border border-foreground/10 bg-card/70 p-1.5 backdrop-blur-md">
            <div className="flex flex-col items-center gap-1 py-1"><Speed className="h-8 w-16 border-0 bg-transparent px-2"/><span className="text-[10px] font-semibold text-muted-foreground">Velocidade</span></div>
            <Tool label="Lista de capítulos" text="Capítulos" disabled={p.isSample} onClick={() => setPanel("chapters")}><ListMusic/></Tool>
            <Tool label="Timer para dormir" text={p.sleepAt ? formatClock(p.remainingSleep) : "Timer"} active={!!p.sleepAt} onClick={() => setPanel("timer")}><Moon/></Tool>
            <Tool label="Adicionar marcador" text="Marcar" disabled={p.isSample} onClick={() => setPanel("bookmark")}><BookmarkPlus/></Tool>
            <Tool label="Comentários do capítulo" text="Comentar" disabled={!chapter} onClick={openComments}><MessageCircle/></Tool>
            <Tool label={animations ? "Pausar animações" : "Ativar animações"} text="Clima" active={animations} onClick={() => setAnimations(!animations)}><Sparkles/></Tool>
          </div>
          <div className="hidden items-center justify-center gap-3 sm:flex"><Volume2 className="size-4 text-muted-foreground"/><input aria-label="Volume" type="range" min={0} max={1} step={.05} value={p.volume} onChange={e => p.setVolume(Number(e.target.value))} style={fill(p.volume, 1)} className="player-range w-40"/></div>
          <SponsorBanner placement="player" compact/>
        </div>
      </div>
    </aside> : <aside aria-label="Player de áudio" className="fixed inset-x-2 bottom-[max(0.5rem,env(safe-area-inset-bottom))] z-40 isolate mx-auto max-w-5xl overflow-hidden rounded-2xl border border-foreground/10 bg-card shadow-cover sm:inset-x-4 sm:bottom-4">
      <Atmosphere environment={p.activeEnvironment} paused={!animations || !p.playing}/>
      <div aria-hidden="true" className="absolute inset-x-0 top-0 z-10 h-0.5 bg-foreground/10 lg:hidden"><div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${Math.min(100, p.time / Math.max(p.duration, 0.001) * 100)}%` }}/></div>
      <div className="relative z-10 flex items-center gap-2 p-2 sm:gap-4 sm:p-3">
        <button type="button" aria-label="Abrir player imersivo" onClick={() => setExpanded(true)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left focus-visible:outline-2 focus-visible:outline-primary lg:w-64 lg:flex-none">
          {p.activeCharacter ? <CharacterThumb character={p.activeCharacter}/> : <Cover url={book.coverUrl} className="size-12 shrink-0 rounded-xl sm:size-14"/>}
          <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{p.activeCharacter ? p.activeCharacter.name : book.title}</span><span className="mt-0.5 block truncate text-xs text-muted-foreground">{p.activeCharacter ? "Nesta cena" : subtitle}</span>{p.sleepAt && <span className="mt-0.5 block text-[10px] text-primary">Pausa em {formatClock(p.remainingSleep)}</span>}</span>
          <ChevronUp className="hidden size-4 shrink-0 text-muted-foreground sm:block lg:hidden"/>
        </button>
        <div className="flex shrink-0 items-center gap-1"><span className="hidden sm:block"><Skip back/></span><PlayButton/><span className="hidden sm:block"><Skip/></span></div>
        <div className="hidden min-w-0 flex-1 items-center gap-3 lg:flex"><span className="w-11 shrink-0 text-right text-[11px] tabular-nums text-muted-foreground">{formatClock(p.time)}</span>{seek("min-w-0 flex-1")}<span className="w-11 shrink-0 text-[11px] tabular-nums text-muted-foreground">{formatClock(p.duration)}</span></div>
        <div className="hidden shrink-0 items-center gap-1 md:flex"><Speed/><Button variant="ghost" size="icon" aria-label="Lista de capítulos" disabled={p.isSample} onClick={() => setPanel("chapters")}><ListMusic/></Button><Button variant="ghost" size="icon" aria-label="Timer para dormir" onClick={() => setPanel("timer")} className={p.sleepAt ? "text-primary" : ""}><Moon/></Button><Button variant="ghost" size="icon" aria-label="Adicionar marcador" disabled={p.isSample} onClick={() => setPanel("bookmark")}><BookmarkPlus/></Button></div>
        {chapter && <Button variant="ghost" size="icon" aria-label="Comentários do capítulo" className="shrink-0" onClick={openComments}><MessageCircle/></Button>}
        <Button variant="ghost" size="icon" aria-label="Fechar player" className="shrink-0 rounded-full text-muted-foreground" onClick={close}><X/></Button>
      </div>
    </aside>}
    <Dialog open={!!panel} onOpenChange={o => !o && setPanel(null)}><DialogContent className="max-h-[85dvh] overflow-y-auto"><DialogHeader><DialogTitle>{panel === "chapters" ? "Capítulos" : panel === "timer" ? "Timer para dormir" : "Adicionar marcador"}</DialogTitle><DialogDescription>{panel === "timer" ? "O áudio pausa automaticamente quando o tempo terminar." : panel === "chapters" ? "Cada capítulo volta de onde você parou." : book.title}</DialogDescription></DialogHeader>
      {panel === "chapters" && <div className="space-y-1.5">{chapters.map(c => { const s = saved.data?.get(c.id); const at = resumePosition(s, c.durationSeconds); const current = c.id === p.chapter?.id; return <button type="button" key={c.id} onClick={() => { if (!current) p.selectChapter(c.id); setPanel(null); }} className={`grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-primary ${current ? "bg-primary/10" : ""}`}><span className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${current ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>{s?.completed && !current ? <Check className="size-4"/> : c.position}</span><span className="min-w-0"><span className="block truncate text-sm font-semibold">{c.title}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{current ? "Tocando agora" : s?.completed ? "Concluído" : at > 0 ? `Você parou em ${formatClock(at)}` : "Ainda não ouvido"}</span></span><span className="text-xs tabular-nums text-muted-foreground">{formatClock(c.durationSeconds)}</span></button>; })}</div>}
      {panel === "timer" && <div>{p.sleepAt && <p className="mb-4 text-primary">Pausa em {formatClock(p.remainingSleep)}</p>}<div className="grid grid-cols-3 gap-2">{[5,15,30,45,60,90].map(n => <Button key={n} variant="secondary" onClick={() => { p.setSleep(n); setPanel(null); toast(`Timer de ${n} minutos ativado`); }}>{n} min</Button>)}</div><Button variant="ghost" className="mt-4 w-full" onClick={() => { p.setSleep(0); setPanel(null); }}>Desativar timer</Button></div>}
      {panel === "bookmark" && <div className="space-y-4"><p className="text-sm text-muted-foreground">{p.chapter?.title} · {formatClock(p.time)}</p><Textarea aria-label="Anotação do marcador" placeholder="O que você quer lembrar deste trecho?" value={note} onChange={e => setNote(e.target.value)} maxLength={2000}/><Button className="w-full" disabled={saveBookmark.isPending} onClick={() => saveBookmark.mutate()}><BookmarkPlus/>Salvar marcador</Button></div>}
    </DialogContent></Dialog>
  </>;
}
