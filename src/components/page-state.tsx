import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { Button } from "./ui/button";
import { BookOpen, Loader2 } from "lucide-react";
export function PageError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return <div className="py-24 text-center"><h1 className="text-3xl">Não foi possível abrir esta página</h1><p className="my-4 text-muted-foreground">Tente novamente em alguns instantes.</p><Button onClick={() => { void router.invalidate(); reset(); }}>Tentar novamente</Button></div>;
}
export function PageNotFound() {
  return <div className="py-24 text-center"><BookOpen className="mx-auto mb-5 size-12 text-primary"/><h1 className="text-3xl">Esta história não está aqui</h1><p className="my-4 text-muted-foreground">O livro ou a página não foi encontrado.</p><Button asChild><Link to="/catalogo">Explorar catálogo</Link></Button></div>;
}
export function LoadingState() { return <div className="flex min-h-64 items-center justify-center gap-3 text-muted-foreground"><Loader2 className="size-5 animate-spin"/>Carregando...</div>; }
