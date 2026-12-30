import { Atmosphere, CharacterPortrait } from "./atmosphere";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Play, Pause, RotateCcw, RotateCw, ListMusic, Moon, BookmarkPlus, Volume2, X, Loader2, Headphones, Maximize2, Minimize2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { usePlayer } from "./player-provider";
import { useAuth } from "@/hooks/use-auth";
import { supabase } from "@/integrations/supabase/client";
import { formatClock, PLAYBACK_RATES, SKIP_SECONDS } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
export function PlayerBar() {
  const p = usePlayer(); const { user } = useAuth(); const qc = useQueryClient();
  const [panel, setPanel] = useState<"chapters" | "timer" | "bookmark" | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [animations, setAnimations] = useState(true);
  const [note, setNote] = useState("");
  const saveBookmark = useMutation({ mutationFn: async () => {
    if (!user || !p.book || !p.chapter) throw new Error("Abra um capítulo para marcar");
    const res = await supabase.from("bookmarks").insert({ user_id: user.id, book_id: p.book.id, chapter_id: p.chapter.id, position_seconds: p.time, note });
    if (res.error) throw new Error("Não foi possível salvar o marcador");
  }, onSuccess: () => { toast.success("Marcador salvo"); setPanel(null); setNote(""); void qc.invalidateQueries({ queryKey: ["me", "bookmarks"] }); }, onError: e => toast.error(e.message) });
  if (!p.book) return null;
  return <>
    <aside aria-label="Player de áudio" className={`fixed z-40 isolate overflow-hidden border-t border-primary/20 bg-background ${expanded ? "inset-0 overflow-y-auto" : "inset-x-0 bottom-0"}`}>
      <Atmosphere environment={p.activeEnvironment} paused={!animations || !p.playing}/>
      <div className={`relative z-10 mx-auto flex max-w-5xl flex-col px-4 pb-[env(safe-area-inset-bottom)] sm:px-8 ${expanded ? "min-h-dvh justify-between py-6" : "py-3"}`}>
        <div className="flex items-center justify-between gap-3"><div className="min-w-0"><Link to="/livro/$slug" params={{slug:p.book.slug}} className="block truncate text-sm font-bold">{p.book.title}</Link><p className="mt-1 truncate text-xs text-muted-foreground">{p.isSample ? "Amostra gratuita" : p.chapter?.title}</p></div><div className="flex shrink-0 gap-1"><Button variant="ghost" size="icon" aria-label={expanded?"Minimizar player":"Abrir player imersivo"} onClick={()=>setExpanded(!expanded)}>{expanded?<Minimize2/>:<Maximize2/>}</Button><Button variant="ghost" size="icon" aria-label="Fechar player" onClick={p.close}><X/></Button></div></div>
        {(expanded || p.activeCharacter) && <div className={`flex items-center justify-center ${expanded ? "my-10 min-h-64" : "my-3"}`}>{p.activeCharacter ? <CharacterPortrait character={p.activeCharacter} large={expanded}/> : <div className="text-center">{p.book.coverUrl&&<img src={p.book.coverUrl} alt="Capa do audiolivro" width={260} height={320} className="mx-auto h-64 w-48 rounded-2xl object-cover shadow-cover"/>}<p className="mt-6 font-serif text-3xl">Cada capítulo, um novo mundo.</p></div>}</div>}
        <div className="mt-3 space-y-3"><div className="flex items-center gap-3"><span className="w-12 shrink-0 text-xs tabular-nums text-muted-foreground">{formatClock(p.time)}</span><input aria-label="Progresso do áudio" type="range" min={0} max={p.duration||1} step={.1} value={Math.min(p.time,p.duration||1)} onChange={e=>p.seek(Number(e.target.value))} className="h-1 min-w-0 flex-1 accent-primary"/><span className="w-12 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{formatClock(p.duration)}</span></div>
        <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-4"><Button variant="ghost" size="icon" aria-label="Voltar 15 segundos" onClick={()=>p.seek(p.time-SKIP_SECONDS)} className="relative"><RotateCcw/><span className="absolute text-[8px]">15</span></Button><Button aria-label={p.playing?"Pausar":"Reproduzir"} size="icon-lg" className="rounded-full" onClick={p.toggle} disabled={p.busy}>{p.busy?<Loader2 className="animate-spin"/>:p.playing?<Pause className="fill-current"/>:<Play className="fill-current"/>}</Button><Button variant="ghost" size="icon" aria-label="Avançar 15 segundos" onClick={()=>p.seek(p.time+SKIP_SECONDS)} className="relative"><RotateCw/><span className="absolute text-[8px]">15</span></Button><Select value={String(p.rate)} onValueChange={v=>p.setRate(Number(v))}><SelectTrigger aria-label="Velocidade do áudio" className="w-20 border-0"><SelectValue/></SelectTrigger><SelectContent>{PLAYBACK_RATES.map(r=><SelectItem key={r} value={String(r)}>{r}x</SelectItem>)}</SelectContent></Select><Button variant="ghost" size="icon" aria-label="Lista de capítulos" disabled={p.isSample} onClick={()=>setPanel("chapters")}><ListMusic/></Button><Button variant="ghost" size="icon" aria-label="Timer para dormir" onClick={()=>setPanel("timer")} className={p.sleepAt?"text-primary":""}><Moon/></Button><Button variant="ghost" size="icon" aria-label="Adicionar marcador" disabled={p.isSample} onClick={()=>setPanel("bookmark")}><BookmarkPlus/></Button>{expanded&&<><Button variant="ghost" size="icon" aria-label={animations?"Pausar animações":"Ativar animações"} onClick={()=>setAnimations(!animations)}><Sparkles/></Button><Volume2 className="size-4 text-muted-foreground"/><input aria-label="Volume" type="range" min={0} max={1} step={.05} value={p.volume} onChange={e=>p.setVolume(Number(e.target.value))} className="w-20 accent-primary"/></>}</div>{p.sleepAt&&<p className="text-center text-xs text-primary">Pausa em {formatClock(p.remainingSleep)}</p>}</div>
      </div>
    </aside>
    <Dialog open={!!panel} onOpenChange={open => !open && setPanel(null)}><DialogContent><DialogHeader><DialogTitle>{panel === "chapters" ? "Capítulos" : panel === "timer" ? "Timer para dormir" : "Adicionar marcador"}</DialogTitle><DialogDescription>{panel === "timer" ? "O áudio pausa automaticamente quando o tempo terminar." : p.book.title}</DialogDescription></DialogHeader>
      {panel === "chapters" && <div className="space-y-2">{p.book.chapters.map(c => <Button key={c.id} variant={c.id === p.chapter?.id ? "secondary" : "ghost"} className="h-auto w-full justify-between py-3" onClick={() => { p.selectChapter(c.id); setPanel(null); }}><span>{c.position}. {c.title}</span><span className="text-xs text-muted-foreground">{formatClock(c.durationSeconds)}</span></Button>)}</div>}
      {panel === "timer" && <div>{p.sleepAt && <p className="mb-4 text-primary">Pausa em {formatClock(p.remainingSleep)}</p>}<div className="grid grid-cols-3 gap-2">{[5,15,30,45,60,90].map(n => <Button key={n} variant="secondary" onClick={() => { p.setSleep(n); setPanel(null); toast(`Timer de ${n} minutos ativado`); }}>{n} min</Button>)}</div><Button variant="ghost" className="mt-4 w-full" onClick={() => { p.setSleep(0); setPanel(null); }}>Desativar timer</Button></div>}
      {panel === "bookmark" && <div className="space-y-4"><p className="text-sm text-muted-foreground">{p.chapter?.title} · {formatClock(p.time)}</p><Textarea aria-label="Anotação do marcador" placeholder="O que você quer lembrar deste trecho?" value={note} onChange={e => setNote(e.target.value)} maxLength={2000}/><Button className="w-full" disabled={saveBookmark.isPending} onClick={() => saveBookmark.mutate()}><BookmarkPlus/>Salvar marcador</Button></div>}
    </DialogContent></Dialog>
  </>;
}
