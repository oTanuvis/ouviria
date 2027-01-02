import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChevronLeft, ChevronRight, Headphones, Pause, Play, Sparkles } from "lucide-react";
import { BookCover } from "@/components/book-card";
import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { usePlayer } from "@/components/player/player-provider";
import { formatDuration } from "@/lib/format";
import { splitHighlight, type HomeBanner } from "@/lib/home-banners";

const ADVANCE_MS = 7000;

function MainButton({ banner }: { banner: HomeBanner }) {
  if (!banner.buttonLabel) return null;
  const label = <>{banner.buttonLabel}<ArrowRight className="size-4"/></>;
  const className = "h-10 rounded-full px-5 text-xs font-bold sm:h-11 sm:px-6";
  if (banner.target.kind === "link") return <Button asChild size="lg" className={className}><a href={banner.target.url} target="_blank" rel="noopener noreferrer">{label}</a></Button>;
  if (banner.target.kind === "book") return <Button asChild size="lg" className={className}><Link to="/livro/$slug" params={{ slug: banner.target.slug }}>{label}</Link></Button>;
  return <Button asChild size="lg" className={className}><Link to="/catalogo">{label}</Link></Button>;
}

function BannerText({ banner, first }: { banner: HomeBanner; first: boolean }) {
  const player = usePlayer();
  const Heading = first ? "h1" : "h2";
  const title = splitHighlight(banner.title, banner.highlight);
  const book = banner.book; const sample = banner.showSample ? book?.sampleUrl : null;
  return <>
    {banner.eyebrow && <span className="inline-flex max-w-full items-center gap-2 rounded-full border border-primary/25 bg-primary/10 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.16em] text-primary sm:px-3 sm:py-1.5 sm:text-[10px]"><Sparkles className="size-3 shrink-0"/><span className="truncate">{banner.eyebrow}</span></span>}
    <Heading className="mt-3 whitespace-pre-line break-words text-[26px] leading-[1.15] sm:mt-6 sm:text-4xl lg:text-[49px]">{title.before}{title.match && <span className="italic text-primary">{title.match}</span>}{title.after}</Heading>
    {banner.body && <p className="mt-2.5 line-clamp-2 text-[12px] leading-5 text-muted-foreground sm:mt-4 sm:max-w-sm sm:line-clamp-none sm:text-[13px] sm:leading-6">{banner.body}</p>}
    {(banner.buttonLabel || (book && sample)) && <div className="mt-4 flex flex-wrap items-center gap-2 sm:mt-6 sm:gap-3"><MainButton banner={banner}/>{book && sample && <Button variant="ghost" className="h-10 px-3 text-xs sm:h-11 sm:px-4" aria-label="Ouvir uma amostra" onClick={() => void player.playSample(book, sample)}><Play className="size-4"/><span className="hidden sm:inline">Ouvir uma amostra</span></Button>}</div>}
    {banner.footnote && <div className="mt-4 hidden items-center gap-2 text-[10px] text-muted-foreground sm:mt-6 sm:flex"><Headphones className="size-3.5 shrink-0 text-primary"/>{banner.footnote}</div>}
  </>;
}

function BannerSlide({ banner, first }: { banner: HomeBanner; first: boolean }) {
  const book = banner.book; const Sub = first ? "h2" : "h3";
  if (banner.layout === "image" && banner.image) {
    return <section data-testid={`home-banner-${banner.id}`} data-layout="image" className="relative isolate flex h-full min-h-[260px] overflow-hidden rounded-3xl border border-foreground/10 bg-card sm:min-h-[440px] lg:min-h-[400px]">
      <img src={banner.image.url} alt="" width={banner.image.width} height={banner.image.height} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "low"} className="absolute inset-0 -z-20 size-full object-cover"/>
      <div className="home-hero-veil -z-10"/>
      <div className="flex w-full max-w-xl flex-col justify-end px-4 py-5 sm:px-10 sm:py-8 lg:justify-center lg:px-12 lg:py-11">
        <BannerText banner={banner} first={first}/>
        {book && <Link to="/livro/$slug" params={{ slug: book.slug }} className="mt-4 flex w-fit max-w-full items-center gap-2 rounded-lg border border-border bg-background/85 py-1.5 pl-1.5 pr-3 backdrop-blur focus-visible:outline-2 focus-visible:outline-primary sm:mt-6 sm:gap-3 sm:rounded-xl sm:py-2 sm:pl-2 sm:pr-4"><span className="w-8 shrink-0 sm:w-11"><BookCover book={book} className="rounded-lg"/></span><span className="min-w-0"><span className="block truncate text-[11px] font-bold">{banner.sideLabel || book.title}</span><span className="mt-0.5 hidden truncate text-[10px] text-muted-foreground sm:block">{banner.sideLabel ? `${book.title} · ` : ""}{book.categoryName} · {formatDuration(book.durationSeconds)}</span></span></Link>}
      </div>
    </section>;
  }
  return <section data-testid={`home-banner-${banner.id}`} data-layout="cover" className="bg-hero relative isolate h-full overflow-hidden rounded-3xl border border-foreground/10 bg-card px-4 py-5 sm:px-10 sm:py-8 lg:min-h-[370px] lg:px-12 lg:py-11">
    <div className={`relative z-10 flex items-center gap-4 sm:block ${book ? "lg:grid lg:grid-cols-[1.2fr_1fr] lg:items-center lg:gap-10" : ""}`}>
      <div className="min-w-0 max-w-lg flex-1"><BannerText banner={banner} first={first}/></div>
      {book && <div className="relative w-[92px] shrink-0 -rotate-3 sm:hidden"><BookCover book={book} priority={first}/></div>}
      {book && <div className="relative mx-auto mt-10 hidden w-full max-w-[330px] items-center justify-center sm:flex lg:mt-0">
        <div className="absolute size-[310px] rounded-full border border-primary/10 sm:size-[360px]"/><div className="absolute size-[245px] rounded-full border border-primary/10 sm:size-[280px]"/>
        <div className="relative w-[225px] rotate-6 rounded-2xl shadow-cover transition-transform duration-500 hover:rotate-0 sm:w-[240px]"><BookCover book={book} priority={first}/><div className="absolute inset-x-0 bottom-0 rounded-b-xl bg-linear-to-t from-background via-background/80 to-transparent px-5 pb-4 pt-20">{banner.coverLabel && <p className="text-[9px] font-bold uppercase tracking-[.2em] text-primary">{banner.coverLabel}</p>}<Sub className="mt-1 text-[25px] leading-tight">{book.title}</Sub><p className="mt-2 text-[10px] text-muted-foreground">{book.authorName}</p></div></div>
        {banner.sideLabel && <div className="absolute -bottom-3 left-2 flex items-center gap-2 rounded-xl border border-border bg-background/90 px-4 py-3 shadow-cover backdrop-blur"><span className="flex size-8 items-center justify-center rounded-full bg-primary/15 text-primary"><Headphones className="size-4"/></span><div><p className="text-[10px] font-bold">{banner.sideLabel}</p><p className="mt-0.5 text-[9px] text-muted-foreground">{book.categoryName} · {formatDuration(book.durationSeconds)}</p></div></div>}
      </div>}
    </div>
  </section>;
}

/** Top of the home page: one banner, or a carousel when several are on air. */
export function HomeHero({ banners }: { banners: HomeBanner[] }) {
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [held, setHeld] = useState(false);
  const many = banners.length > 1;
  // Decided after mount: the server cannot know whether the visitor prefers reduced motion.
  useEffect(() => { if (many) setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches); }, [many]);
  useEffect(() => {
    if (!api) return;
    const onSelect = () => setSelected(api.selectedScrollSnap());
    onSelect(); api.on("select", onSelect); api.on("reInit", onSelect);
    return () => { api.off("select", onSelect); api.off("reInit", onSelect); };
  }, [api]);
  // The wait restarts after every change, so a banner the visitor just chose stays for a full turn.
  useEffect(() => {
    if (!api || !playing || held) return;
    const timer = window.setInterval(() => api.scrollNext(), ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [api, playing, held, selected]);
  const only = banners[0];
  if (!only) return null;
  if (!many) return <BannerSlide banner={only} first/>;
  return <div data-testid="home-hero" onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)} onFocusCapture={() => setHeld(true)} onBlurCapture={() => setHeld(false)} onTouchStart={() => setHeld(true)} onTouchEnd={() => setHeld(false)} onTouchCancel={() => setHeld(false)}>
    <Carousel aria-label="Destaques da Ouviria" opts={{ loop: true }} setApi={setApi}>
      <CarouselContent>{banners.map((banner, i) => <CarouselItem key={banner.id} role="group" aria-roledescription="slide" aria-label={`Banner ${i + 1} de ${banners.length}`} inert={i !== selected}><BannerSlide banner={banner} first={i === 0}/></CarouselItem>)}</CarouselContent>
    </Carousel>
    <div className="mt-3 flex items-center justify-between gap-3 sm:mt-4">
      <div className="flex items-center gap-1">{banners.map((banner, i) => <button key={banner.id} type="button" aria-label={`Ir para o banner ${i + 1}`} aria-current={i === selected ? "true" : undefined} onClick={() => api?.scrollTo(i)} className="flex size-6 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-primary sm:size-7"><span className={`block h-1.5 rounded-full transition-all ${i === selected ? "w-5 bg-primary sm:w-6" : "w-1.5 bg-foreground/25"}`}/></button>)}</div>
      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="icon" className="size-7 rounded-full sm:size-8" aria-label={playing ? "Pausar a troca de banners" : "Retomar a troca de banners"} onClick={() => setPlaying(p => !p)}>{playing ? <Pause className="size-3.5"/> : <Play className="size-3.5"/>}</Button>
        <Button type="button" variant="outline" size="icon" className="size-7 rounded-full sm:size-8" aria-label="Banner anterior" onClick={() => api?.scrollPrev()}><ChevronLeft className="size-4"/></Button>
        <Button type="button" variant="outline" size="icon" className="size-7 rounded-full sm:size-8" aria-label="Próximo banner" onClick={() => api?.scrollNext()}><ChevronRight className="size-4"/></Button>
      </div>
    </div>
  </div>;
}
