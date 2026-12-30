import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { BookOpen, Heart, CheckCircle2, Headphones } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useLibrary } from "@/hooks/use-library";
import { pageMeta } from "@/lib/meta";
import { BookCard } from "@/components/book-card";
import { LoadingState } from "@/components/page-state";
import { Button } from "@/components/ui/button";
export const Route=createFileRoute("/_authenticated/biblioteca")({validateSearch:z.object({aba:z.string().optional()}),head:()=>pageMeta("Minha biblioteca","Suas histórias em andamento, concluídas e favoritas."),component:Library});
function Library(){const {aba}=Route.useSearch();const navigate=Route.useNavigate();const library=useLibrary();const tab=aba||"andamento";const items=tab==="favoritos"?(library.data?.favorites??[]):(library.data?.progress??[]).filter(p=>p.completed===(tab==="concluidos")).map(p=>p.book);
 return <><p className="text-xs text-primary">Suas histórias, sempre com você</p><h1 className="mt-3 text-4xl">Minha biblioteca<span className="text-primary">.</span></h1><div className="my-7 flex gap-2 border-b border-border pb-3">{[{id:"andamento",name:"Em andamento",Icon:Headphones},{id:"concluidos",name:"Concluídos",Icon:CheckCircle2},{id:"favoritos",name:"Favoritos",Icon:Heart}].map(t=><Button key={t.id} variant={tab===t.id?"secondary":"ghost"} onClick={()=>void navigate({to:".",search:{aba:t.id}})} className="text-xs"><t.Icon className="size-4"/>{t.name}</Button>)}</div>{library.isLoading?<LoadingState/>:library.error?<p role="alert">Não foi possível carregar sua biblioteca.</p>:items.length?<div className="grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-6">{items.map(b=><div key={b.id}><BookCard book={b}/>{tab!=="favoritos"&&<p className="mt-3 text-[10px] text-primary">{library.data?.progress.find(p=>p.book.id===b.id)?.progressPercent}% concluído</p>}</div>)}</div>:<div className="py-20 text-center"><BookOpen className="mx-auto mb-5 size-12 text-primary"/><h2 className="text-2xl">Sua próxima história está esperando</h2><p className="my-4 text-sm text-muted-foreground">{tab==="favoritos"?"Toque no coração de um livro para guardá-lo aqui.":tab==="concluidos"?"Os livros que você terminar aparecem aqui.":"Dê play em um audiolivro e continue de onde parou."}</p><Button asChild><Link to="/catalogo">Explorar catálogo</Link></Button></div>}</>;
}
