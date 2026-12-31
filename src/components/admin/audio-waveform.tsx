import { useEffect, useRef, useState } from "react";
import type WaveSurfer from "wavesurfer.js";
import { Button } from "@/components/ui/button";
import { Play, Pause, ZoomIn, ZoomOut } from "lucide-react";
import { formatClock } from "@/lib/format";
// Imports and audio decoding are deferred to the browser, never SSR.
export function AudioWaveform({ url, onRange, onTime }: { url: string; onRange: (start: number, end: number) => void; onTime: (time: number) => void }) {
  const source = useRef(url); source.current = url;
  const audioPath = url.split("?")[0];
  const container = useRef<HTMLDivElement>(null); const wave = useRef<WaveSurfer | null>(null); const callbacks = useRef({ onRange, onTime }); callbacks.current = { onRange, onTime };
  const [ready, setReady] = useState(false); const [error, setError] = useState(""); const [playing, setPlaying] = useState(false); const [time, setTime] = useState(0); const [duration, setDuration] = useState(0);
  const zoom = useRef(0); const pointers = useRef(new Map<number, number>()); const pinch = useRef(0);
  function zoomBy(factor: number, anchor = 0.5) { const w = wave.current; const el = container.current; if (!w || !el || !w.getDuration()) return; const min = el.clientWidth / w.getDuration(); const before = zoom.current || min; const next = Math.max(min, Math.min(1200, before * factor)); const scroll = w.getScroll(); zoom.current = next; w.zoom(next); w.setScroll((scroll + el.clientWidth * anchor) * (next / before) - el.clientWidth * anchor); }
  useEffect(() => {
    let disposed = false; let destroy: (() => void) | undefined; setReady(false); setError("");
    void (async () => {
      const [{ default: Wave }, { default: Regions }] = await Promise.all([import("wavesurfer.js"), import("wavesurfer.js/dist/plugins/regions.esm.js")]);
      if (disposed || !container.current) return;
      const regions = Regions.create();
      const colors = () => { const css = getComputedStyle(document.documentElement); return { waveColor: css.getPropertyValue("--muted-foreground").trim(), progressColor: css.getPropertyValue("--primary-text").trim(), cursorColor: css.getPropertyValue("--foreground").trim() }; };
      const w = Wave.create({ container: container.current, url: source.current, height: 140, ...colors(), barWidth: 2, barGap: 2, normalize: true, autoScroll: true, plugins: [regions] });
      wave.current = w;
      const observer = new MutationObserver(() => w.setOptions(colors()));
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      w.on("ready", d => { if (disposed) return; setReady(true); setDuration(d); regions.enableDragSelection({ color: "color-mix(in oklab, var(--primary) 18%, transparent)" }); });
      w.on("timeupdate", t => { setTime(t); callbacks.current.onTime(t); });
      w.on("play", () => setPlaying(true)); w.on("pause", () => setPlaying(false));
      w.on("error", () => { if (!disposed) setError("Não foi possível carregar as ondas. Tente reabrir o editor."); });
      regions.on("region-created", region => { for (const r of regions.getRegions()) if (r !== region) r.remove(); callbacks.current.onRange(region.start, region.end); });
      regions.on("region-updated", region => callbacks.current.onRange(region.start, region.end));
      const el = container.current;
      const wheel = (event: WheelEvent) => { event.preventDefault(); if (event.shiftKey) w.setScroll(w.getScroll() + event.deltaY + event.deltaX); else { const dy = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1); zoomBy(Math.exp(-dy * 0.0015), (event.clientX - el.getBoundingClientRect().left) / el.clientWidth); } };
      el.addEventListener("wheel", wheel, { passive: false });
      destroy = () => { observer.disconnect(); el.removeEventListener("wheel", wheel); w.destroy(); wave.current = null; };
    })().catch(() => { if (!disposed) setError("Não foi possível abrir o áudio."); });
    return () => { disposed = true; destroy?.(); };
  }, [audioPath]);
  return <div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><Button size="sm" disabled={!ready} onClick={() => void wave.current?.playPause()} aria-label={playing ? "Pausar prévia" : "Reproduzir prévia"}>{playing ? <Pause/> : <Play/>}{playing ? "Pausar" : "Ouvir capítulo"}</Button><span className="text-xs tabular-nums text-muted-foreground">{formatClock(time)} / {formatClock(duration)}</span></div><div className="flex gap-1"><Button variant="outline" size="icon" disabled={!ready} aria-label="Diminuir zoom" onClick={() => zoomBy(0.8)}><ZoomOut/></Button><Button variant="outline" size="icon" disabled={!ready} aria-label="Aumentar zoom" onClick={() => zoomBy(1.25)}><ZoomIn/></Button></div></div>
    {!ready && !error && <p role="status" className="text-xs text-muted-foreground">Carregando ondas do áudio…</p>}{error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div ref={container} data-testid="audio-waveform" className="overflow-hidden rounded-xl border border-border bg-background p-2" style={{ touchAction: "pan-y" }} onPointerDown={e => { pointers.current.set(e.pointerId, e.clientX); if (pointers.current.size === 2) { const v = [...pointers.current.values()]; pinch.current = Math.abs((v[0] ?? 0) - (v[1] ?? 0)); e.currentTarget.setPointerCapture(e.pointerId); } }} onPointerMove={e => { if (!pointers.current.has(e.pointerId)) return; pointers.current.set(e.pointerId, e.clientX); if (pointers.current.size === 2) { const v = [...pointers.current.values()]; const d = Math.abs((v[0] ?? 0) - (v[1] ?? 0)); if (pinch.current > 0 && d > 0) zoomBy(d / pinch.current); pinch.current = d; } }} onPointerUp={e => pointers.current.delete(e.pointerId)} onPointerCancel={e => pointers.current.delete(e.pointerId)}/>
    <p className="text-xs text-muted-foreground">Arraste nas ondas para marcar um trecho. Use a roda para zoom e Shift + roda para deslocar. No celular, use os botões ou dois dedos.</p>
  </div>;
}
