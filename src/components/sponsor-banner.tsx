import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { getSponsors } from "@/lib/sponsors.functions";
import type { SponsorPlacement } from "@/lib/sponsors";
/** One sponsor per visit to the page; with several for the same spot, each visit picks one. */
export function SponsorBanner({ placement, compact = false, className = "" }: { placement: SponsorPlacement; compact?: boolean; className?: string }) {
  const load = useServerFn(getSponsors);
  const { data } = useQuery({ queryKey: ["sponsors"], queryFn: () => load(), staleTime: 300_000 });
  const list = (data ?? []).filter(s => s.placement === placement);
  const [pick, setPick] = useState(0);
  useEffect(() => { if (list.length > 1) setPick(Math.floor(Math.random() * list.length)); }, [list.length]);
  const sponsor = list[pick % Math.max(1, list.length)];
  if (!sponsor) return null;
  return <aside aria-label="Patrocínio" data-testid={`sponsor-${placement}`} className={className}>
    <a href={sponsor.linkUrl} target="_blank" rel="sponsored noopener noreferrer" className={`group block overflow-hidden border border-foreground/10 bg-card focus-visible:outline-2 focus-visible:outline-primary ${compact ? "rounded-xl" : "rounded-2xl"}`}>
      <img src={sponsor.imageUrl} alt={`Patrocínio: ${sponsor.name}`} width={sponsor.width} height={sponsor.height} loading="lazy" style={{ aspectRatio: `${sponsor.width} / ${sponsor.height}` }} className={`w-full object-cover transition-opacity group-hover:opacity-90 ${compact ? "max-h-20" : "max-h-64"}`}/>
    </a>
    <p className="mt-1.5 text-[10px] uppercase tracking-[.18em] text-muted-foreground">Patrocínio · <span className="normal-case tracking-normal">{sponsor.name}</span></p>
  </aside>;
}
