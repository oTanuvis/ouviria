import { EMPTY_NARRATIVE, activeNarrative, type NarrativeData, type Character, type Environment } from "@/lib/narrative";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getChapterAudio } from "@/lib/listening.functions";
import type { BookDetail, BookSummary, ChapterInfo } from "@/lib/catalog-types";
import { useAuth } from "@/hooks/use-auth";
import { resumePosition } from "@/lib/listening";
import { formatClock } from "@/lib/format";
export type PlayingBook = BookSummary & { chapters: ChapterInfo[] };
type PlayerValue = {
  activeCharacter: Character | null; activeEnvironment: Environment | null;
  book: PlayingBook | null; chapter: ChapterInfo | null; isSample: boolean;
  playing: boolean; busy: boolean; time: number; duration: number; rate: number;
  sleepAt: number | null; remainingSleep: number; volume: number;
  playBook: (book: BookDetail, chapterId?: string, position?: number) => Promise<void>;
  playSample: (book: BookSummary, sampleUrl: string) => Promise<void>;
  toggle: () => void; seek: (time: number) => void; setRate: (rate: number) => void;
  selectChapter: (id: string) => void; setSleep: (minutes: number) => void;
  setVolume: (v: number) => void; close: () => void;
};
const PlayerContext = createContext<PlayerValue | null>(null);
export function PlayerProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const audio = useRef<HTMLAudioElement | null>(null);
  const [narrative, setNarrative] = useState<NarrativeData>(EMPTY_NARRATIVE);
  const [book, setBook] = useState<PlayingBook | null>(null);
  const [chapter, setChapter] = useState<ChapterInfo | null>(null);
  const [isSample, setIsSample] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [busy, setBusy] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRateState] = useState(1);
  const [volume, setVolumeState] = useState(1);
  const [sleepAt, setSleepAt] = useState<number | null>(null);
  const [remainingSleep, setRemainingSleep] = useState(0);
  const getAudio = useServerFn(getChapterAudio);
  const current = useRef({ book, chapter, isSample, user }); current.current = { book, chapter, isSample, user };
  const pendingSeek = useRef(0);
  const listened = useRef(0);
  const lastSave = useRef(0);
  const requestId = useRef(0);
  const playChapterRef = useRef<(b: PlayingBook, c: ChapterInfo, pos?: number | "resume") => Promise<void>>(async () => {});
  const save = async (completed = false) => {
    const s = current.current; const a = audio.current;
    if (!s.user || s.isSample || !s.book || !s.chapter || !a) return;
    const delta = listened.current; listened.current = 0;
    const { error } = await supabase.rpc("save_progress", { _book_id: s.book.id, _chapter_id: s.chapter.id, _position: a.currentTime, _completed: completed, _listened_delta: delta });
    if (error) { listened.current += delta; toast.error("Não foi possível salvar o ponto de audição. Tentaremos novamente."); }
    else { void queryClient.invalidateQueries({ queryKey: ["me", "library"] }); void queryClient.invalidateQueries({ queryKey: ["me", "chapters"] }); }
  };
  const saveRef = useRef(save); saveRef.current = save;
  useEffect(() => {
    const a = new Audio(); a.preload = "metadata"; audio.current = a;
    const onTime = () => { setTime(a.currentTime); if (a.currentTime - lastSave.current >= 10) { lastSave.current = a.currentTime; void saveRef.current(); } };
    const onDuration = () => { setDuration(Number.isFinite(a.duration) ? a.duration : 0); if (pendingSeek.current > 0) { a.currentTime = Math.min(pendingSeek.current, a.duration || pendingSeek.current); pendingSeek.current = 0; } };
    const onPlay = () => setPlaying(true);
    const onPause = () => { setPlaying(false); void saveRef.current(); };
    const onError = () => { setBusy(false); setPlaying(false); toast.error("O áudio não pôde ser carregado. Tente abrir o capítulo novamente."); };
    const onEnded = () => {
      setPlaying(false); const s = current.current;
      if (s.isSample) return;
      const index = s.book?.chapters.findIndex(c => c.id === s.chapter?.id) ?? -1;
      const next = s.book?.chapters[index + 1];
      void saveRef.current(!next).then(() => { if (next && s.book) void playChapterRef.current(s.book, next); });
    };
    a.addEventListener("seeked", onTime); a.addEventListener("timeupdate", onTime); a.addEventListener("loadedmetadata", onDuration); a.addEventListener("play", onPlay); a.addEventListener("pause", onPause); a.addEventListener("ended", onEnded); a.addEventListener("error", onError);
    const tick = window.setInterval(() => { if (!a.paused && !current.current.isSample) listened.current += 1; }, 1000);
    const onHide = () => { if (document.visibilityState === "hidden") void saveRef.current(); };
    document.addEventListener("visibilitychange", onHide);
    return () => { void saveRef.current(); a.pause(); a.src = ""; window.clearInterval(tick); document.removeEventListener("visibilitychange", onHide); };
  }, []);
  useEffect(() => { if (!user && !current.current.isSample) { audio.current?.pause(); setBook(null); setChapter(null); } }, [user]);
  useEffect(() => {
    if (!sleepAt) { setRemainingSleep(0); return; }
    const tick = () => { const remaining = Math.max(0, Math.ceil((sleepAt - Date.now()) / 1000)); setRemainingSleep(remaining); if (!remaining) { audio.current?.pause(); setSleepAt(null); toast("Timer encerrado. Boa noite!"); } };
    tick(); const id = window.setInterval(tick, 1000); return () => window.clearInterval(id);
  }, [sleepAt]);
  const startSource = async (url: string, position = 0) => {
    const a = audio.current; if (!a) return;
    pendingSeek.current = position; lastSave.current = position; listened.current = 0;
    a.src = url; a.playbackRate = rate; a.volume = volume; setTime(position); setDuration(0);
    await a.play();
  };
  /** "resume" reopens the chapter where this listener left it; a number starts exactly there. */
  const playChapter = async (b: PlayingBook, c: ChapterInfo, start: number | "resume" = 0) => {
    const req = ++requestId.current; setBusy(true);
    try {
      await saveRef.current(); audio.current?.pause();
      let pos = start === "resume" ? 0 : start;
      if (start === "resume" && user) {
        const saved = await supabase.from("chapter_progress").select("position_seconds, completed").eq("user_id", user.id).eq("chapter_id", c.id).maybeSingle();
        pos = resumePosition(saved.data ? { position: saved.data.position_seconds, completed: saved.data.completed } : null, c.durationSeconds);
      }
      const { url, narrative: scene } = await getAudio({ data: { chapterId: c.id } });
      if (req !== requestId.current) return;
      if (start === "resume" && pos > 0) toast(`Continuando de ${formatClock(pos)}`, { action: { label: "Ouvir do início", onClick: () => { pendingSeek.current = 0; if (audio.current) { audio.current.currentTime = 0; setTime(0); } } } });
      current.current = { book: b, chapter: c, isSample: false, user };
      setNarrative(scene); setBook(b); setChapter(c); setIsSample(false);
      await startSource(url, pos);
    } catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível abrir o áudio"); }
    finally { if (req === requestId.current) setBusy(false); }
  };
  playChapterRef.current = playChapter;
  const playBook = async (b: BookDetail, chapterId?: string, position?: number) => {
    if (!user) { toast("Entre na sua conta para ouvir o livro completo."); return; }
    let target = chapterId; let pos = position ?? 0;
    if (!target) { const p = await supabase.from("progress").select("chapter_id, position_seconds, completed").eq("user_id", user.id).eq("book_id", b.id).maybeSingle(); if (p.data && !p.data.completed) { target = p.data.chapter_id ?? undefined; pos = p.data.position_seconds; } }
    const c = b.chapters.find(c => c.id === target) ?? b.chapters[0];
    if (!c) { toast.error("Este livro ainda não tem capítulos."); return; }
    await playChapter(b, c, chapterId && position === undefined ? "resume" : pos);
  };
  const playSample = async (b: BookSummary, url: string) => {
    ++requestId.current; setBusy(true);
    try { await saveRef.current(); audio.current?.pause(); current.current = { book: { ...b, chapters: [] }, chapter: null, isSample: true, user }; setBook({ ...b, chapters: [] }); setChapter(null); setIsSample(true); setNarrative(EMPTY_NARRATIVE); await startSource(url); }
    catch { toast.error("Não foi possível reproduzir a amostra."); } finally { setBusy(false); }
  };
  const active = activeNarrative(narrative, time);
  return <PlayerContext.Provider value={{ activeCharacter: isSample ? null : active.character, activeEnvironment: isSample ? null : active.environment, book, chapter, isSample, playing, busy, time, duration, rate, sleepAt, remainingSleep, volume, playBook, playSample,
    toggle: () => { const a = audio.current; if (!a) return; if (a.paused) void a.play().catch(() => toast.error("Tente abrir o áudio novamente.")); else a.pause(); },
    seek: t => { const a = audio.current; if (a) { a.currentTime = Math.max(0, Math.min(t, a.duration || 0)); setTime(a.currentTime); void saveRef.current(); } },
    setRate: r => { if (r >= .75 && r <= 2) { setRateState(r); if (audio.current) audio.current.playbackRate = r; } },
    selectChapter: id => { const c = book?.chapters.find(c => c.id === id); if (c && book) void playChapter(book, c, "resume"); },
    setSleep: minutes => setSleepAt(minutes ? Date.now() + minutes * 60000 : null),
    setVolume: v => { setVolumeState(v); if (audio.current) audio.current.volume = v; },
    close: () => { ++requestId.current; audio.current?.pause(); setBook(null); setChapter(null); setSleepAt(null); },
  }}>{children}</PlayerContext.Provider>;
}
export function usePlayer() { const p = useContext(PlayerContext); if (!p) throw new Error("PlayerProvider missing"); return p; }
