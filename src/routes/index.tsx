import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { ArrowRight, Headphones, Play, ChevronRight, BookOpen, Heart, Compass, Feather, WandSparkles, Mic2, Leaf } from "lucide-react";
import { getHome } from "@/lib/catalog.functions";
import { pageMeta } from "@/lib/meta";
import { BookCard, BookCover } from "@/components/book-card";
import { PageError, PageNotFound } from "@/components/page-state";
import { Button } from "@/components/ui/button";
import { useLibrary } from "@/hooks/use-library";
import { useAuth } from "@/hooks/use-auth";
import { HomeHero } from "@/components/home-hero";
import { defaultHomeBanner } from "@/lib/home-banners";
import { SponsorBanner } from "@/components/sponsor-banner";
import type { BookSummary } from "@/lib/catalog-types";
const options = () => queryOptions({queryKey:["home"],queryFn:()=>getHome(),staleTime:60_000});
export const Route = createFileRoute("/")({loader:({context})=>context.queryClient.ensureQueryData(options()),head:()=>pageMeta("Histórias que acompanham você","Descubra seu próximo audiolivro. Ficção, romance, fantasia e muito mais, em português."),component:Home,errorComponent:PageError,notFoundComponent:PageNotFound});
function Shelf({ title, subtitle, books, popular = false }: {title:string;subtitle:string;books:BookSummary[];popular?:boolean}) {
  return <section className="mt-10"><div className="mb-5 flex items-end justify-between gap-3"><div><h2 className="text-2xl sm:text-[28px]">{title}</h2><p className="mt-1 text-xs text-muted-foreground">{subtitle}</p></div><Link to="/catalogo" search={popular?{ordem:"populares"}:{ordem:"recentes"}} className="flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">Ver todos<ArrowRight className="size-3.5"/></Link></div><div className="no-scrollbar grid auto-cols-[155px] grid-flow-col gap-5 overflow-x-auto pb-2 sm:auto-cols-[180px] lg:grid-cols-6 lg:gap-5 lg:overflow-visible">{books.slice(0,6).map(book=><BookCard key={book.id} book={book}/>)}</div></section>;
}
function Home() {
  const {data} = useSuspenseQuery(options()); const auth=useAuth(); const library=useLibrary(); const f=data.featured;
  const categoryIcons = [BookOpen,Compass,Heart,WandSparkles,Mic2,Leaf];
  return <>
    <div className="mb-4 flex items-center justify-between gap-2 sm:mb-6"><p className="text-xs text-muted-foreground">Seu próximo capítulo começa aqui.</p><span className="hidden items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-[10px] font-semibold text-primary sm:inline-flex"><Headphones className="size-3"/>Dê ouvidos à imaginação</span></div>
    <HomeHero banners={data.banners.length ? data.banners : f ? [defaultHomeBanner(f)] : []}/>
    {auth.user && (library.data?.progress.filter(p=>!p.completed).length ?? 0)>0 && <section className="mt-10"><div className="mb-4 flex items-center justify-between"><h2 className="text-2xl">Continuar ouvindo</h2><Link to="/biblioteca" className="text-xs text-primary">Minha biblioteca <ChevronRight className="inline size-3"/></Link></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{library.data?.progress.filter(p=>!p.completed).slice(0,3).map(p=><Link key={p.book.id} to="/livro/$slug" params={{slug:p.book.slug}} className="flex items-center gap-4 rounded-xl border border-border bg-card p-3"><div className="w-16 shrink-0"><BookCover book={p.book}/></div><div className="min-w-0 flex-1"><h3 className="truncate font-sans text-xs font-bold">{p.book.title}</h3><p className="mt-1 text-[10px] text-muted-foreground">{p.progressPercent}% concluído</p><div className="mt-3 h-1 overflow-hidden rounded-full bg-secondary"><div className="h-full bg-primary" style={{width:`${p.progressPercent}%`}}/></div></div><Play className="size-5 text-primary"/></Link>)}</div></section>}
    <Shelf title="Acabaram de chegar" subtitle="Novas vozes, novas histórias. Qual vai ser a sua?" books={data.newest}/>
    <SponsorBanner placement="home" className="mt-10"/>
    <section className="mt-10"><div className="mb-5"><h2 className="text-2xl sm:text-[28px]">Escolha seu universo</h2><p className="mt-1 text-xs text-muted-foreground">Tem uma história para cada versão de você.</p></div><div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{data.categories.map((c,i)=>{const Icon=categoryIcons[i%categoryIcons.length] ?? Feather;return <Link key={c.id} to="/catalogo" search={{categoria:c.slug}} className="group flex min-h-24 flex-col items-start justify-center gap-3 rounded-xl border border-border bg-card px-5 py-4 transition-colors hover:border-primary/40 hover:bg-primary/5"><Icon className="size-5 text-primary"/><span className="text-[11px] font-semibold">{c.name}</span></Link>;})}</div></section>
    <Shelf title="Todo mundo está ouvindo" subtitle="Histórias que conquistaram nossos ouvintes." books={data.popular} popular/>
    <section className="mt-12 flex flex-col items-start justify-between gap-6 rounded-2xl border border-primary/15 bg-primary/5 px-7 py-7 sm:flex-row sm:items-center"><div className="flex items-center gap-5"><span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary/10"><Headphones className="size-7 text-primary"/></span><div><h2 className="text-2xl">Leve uma boa história com você.</h2><p className="mt-2 text-xs text-muted-foreground">No caminho, no sofá, antes de dormir. Seu momento, sua história.</p></div></div><Button asChild variant="outline" className="rounded-full border-primary/40 bg-transparent text-xs text-primary"><Link to={auth.user?"/biblioteca":"/auth"}>{auth.user?"Ir para minha biblioteca":"Começar a ouvir"}<ArrowRight className="size-4"/></Link></Button></section>
  </>;
}
