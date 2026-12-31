import { BookNarrative, ChapterNarrativeEditor } from "./narrative-editor";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { getAdminBook } from "@/lib/admin.functions";
import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminAction, slugify, uploadMedia, audioDuration } from "./admin-controls";

type BookData = Awaited<ReturnType<typeof getAdminBook>>;
export function BookEditor({ id, onBack }: { id: string; onBack: () => void }) {
  const [editingChapter, setEditingChapter] = useState<string | null>(null);
  const fetchBook = useServerFn(getAdminBook);
  const query = useQuery({ queryKey: ["admin", "book", id], queryFn: () => fetchBook({ data: { id } }) });
  if (query.isPending) return <p role="status">Carregando livro…</p>;
  if (query.error || !query.data) return <div><p>Não foi possível carregar o livro.</p><Button onClick={() => void query.refetch()}>Tentar novamente</Button></div>;
  if (editingChapter) return <ChapterNarrativeEditor chapterId={editingChapter} onBack={() => setEditingChapter(null)}/>;
  return <BookForm onEditChapter={setEditingChapter} key={`${id}-${query.data.book?.updated_at ?? "new"}`} id={id} data={query.data} onBack={onBack}/>;
}
function ReferenceSelect({ label, value, options, onChange }: { label: string; value: string | null; options: { id: string; name: string }[]; onChange: (value: string | null) => void }) {
  return <div className="space-y-2"><Label>{label}</Label><Select value={value ?? "none"} onValueChange={v => onChange(v === "none" ? null : v)}><SelectTrigger aria-label={label}><SelectValue placeholder="Selecione"/></SelectTrigger><SelectContent><SelectItem value="none">Não definido</SelectItem>{options.map(o => <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>)}</SelectContent></Select></div>;
}
function BookForm({ id, data, onBack, onEditChapter }: { id: string; data: BookData; onBack: () => void; onEditChapter: (id: string) => void }) {
  const [title, setTitle] = useState(data.book?.title ?? ""); const [slug, setSlug] = useState(data.book?.slug ?? "");
  const [synopsis, setSynopsis] = useState(data.book?.synopsis ?? ""); const [author, setAuthor] = useState(data.book?.author_id ?? null); const [narrator, setNarrator] = useState(data.book?.narrator_id ?? null); const [category, setCategory] = useState(data.book?.category_id ?? null); const [featured, setFeatured] = useState(data.book?.featured ?? false);
  const [cover, setCover] = useState<File | null>(null); const [sample, setSample] = useState<File | null>(null); const [banner, setBanner] = useState<File | null>(null); const [removeBanner, setRemoveBanner] = useState(false); const [busy, setBusy] = useState(false);
  const mutation = useAdminAction();
  async function save() {
    setBusy(true); const uploaded: Awaited<ReturnType<typeof uploadMedia>>[] = [];
    try {
      let cover_url = data.book?.cover_url ?? null; let sample_url = data.book?.sample_url ?? null; let banner_url = removeBanner ? null : data.book?.banner_url ?? null;
      if (cover) { const result = await uploadMedia(cover, "covers", id); uploaded.push(result); cover_url = result.reference; }
      if (sample) { const result = await uploadMedia(sample, "samples", id); uploaded.push(result); sample_url = result.reference; }
      if (banner && !removeBanner) { const result = await uploadMedia(banner, "covers", id); uploaded.push(result); banner_url = result.reference; }
      await mutation.mutateAsync({ action: "saveBook", id, title, slug: slug || slugify(title), synopsis, author_id: author, narrator_id: narrator, category_id: category, featured, cover_url, sample_url, banner_url });
      setCover(null); setSample(null); setBanner(null); setRemoveBanner(false);
    } catch (error) { for (const file of uploaded) await supabase.storage.from(file.bucket).remove([file.path]); if (!mutation.isError) toast.error(error instanceof Error ? error.message : "Não foi possível salvar."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-6"><Button variant="ghost" onClick={onBack}><ArrowLeft className="size-4"/>Voltar aos livros</Button><div><h2 className="text-3xl">{data.book ? "Editar livro" : "Novo livro"}</h2><p className="mt-2 text-sm text-muted-foreground">Salve os dados e adicione os capítulos. Novos livros começam como rascunho.</p></div>
    <form onSubmit={e => { e.preventDefault(); void save(); }} className="grid gap-6 rounded-2xl border border-border bg-card p-5 sm:p-7">
      <div className="grid gap-5 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="book-title">Título</Label><Input id="book-title" required value={title} onChange={e => setTitle(e.target.value)}/></div><div className="space-y-2"><Label htmlFor="book-slug">Endereço do livro</Label><Input id="book-slug" placeholder="gerado-a-partir-do-titulo" pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={e => setSlug(e.target.value)}/></div></div>
      <div className="space-y-2"><Label htmlFor="book-synopsis">Sinopse</Label><Textarea id="book-synopsis" rows={5} value={synopsis} onChange={e => setSynopsis(e.target.value)}/></div>
      <div className="grid gap-5 sm:grid-cols-3"><ReferenceSelect label="Autor" value={author} options={data.authors} onChange={setAuthor}/><ReferenceSelect label="Narrador" value={narrator} options={data.narrators} onChange={setNarrator}/><ReferenceSelect label="Categoria" value={category} options={data.categories} onChange={setCategory}/></div>
      <div className="grid gap-5 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="book-cover">Capa (até 10 MB)</Label>{data.coverPreview && <img src={data.coverPreview} alt="Capa atual" className="h-32 w-24 rounded-lg object-cover"/>}<Input id="book-cover" type="file" accept="image/*" onChange={e => setCover(e.target.files?.[0] ?? null)}/>{data.book?.cover_url && <p className="text-xs text-muted-foreground">Já existe uma capa. Envie outra para substituir.</p>}</div><div className="space-y-2"><Label htmlFor="book-sample">Amostra de áudio (até 50 MB)</Label><Input id="book-sample" type="file" accept="audio/*" onChange={e => setSample(e.target.files?.[0] ?? null)}/>{data.book?.sample_url && <p className="text-xs text-muted-foreground">Amostra já cadastrada.</p>}</div></div>
      <div className="space-y-2"><Label htmlFor="book-banner">Banner da página do livro (opcional, até 10 MB)</Label>{data.bannerPreview && !removeBanner && <img src={data.bannerPreview} alt="Banner atual" className="aspect-video w-full max-w-sm rounded-lg object-cover"/>}<Input id="book-banner" type="file" accept="image/*" disabled={removeBanner} onChange={e => setBanner(e.target.files?.[0] ?? null)}/><p className="text-xs text-muted-foreground">Imagem larga, como 1920 × 1080, com o assunto principal no centro. Sem banner, a capa do livro é usada como fundo.</p>{data.book?.banner_url && <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={removeBanner} onChange={e => setRemoveBanner(e.target.checked)}/>Remover o banner e voltar a usar a capa</label>}</div>
      <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={featured} onChange={e => setFeatured(e.target.checked)}/>Destacar na página inicial</label>
      <div><Button type="submit" disabled={busy || mutation.isPending}><Upload className="size-4"/>{busy ? "Salvando…" : "Salvar livro"}</Button></div>
    </form>
    {data.book && <BookNarrative bookId={id}/>}
    {data.book && <section className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">Capítulos</h2><span className="text-xs text-muted-foreground">A ordem segue o número de cada capítulo.</span></div>{data.chapters.map(c => <ChapterForm key={`${c.id}-${c.position}-${c.audio_path}`} bookId={id} chapter={c} onEdit={() => onEditChapter(c.id)} initialPosition={c.position}/>)}<ChapterForm key={data.chapters.length} bookId={id} initialPosition={Math.max(0, ...data.chapters.map(c => c.position)) + 1}/></section>}
  </div>;
}
function ChapterForm({ bookId, chapter, initialPosition, onEdit }: { bookId: string; chapter?: Tables<"chapters">; initialPosition: number; onEdit?: () => void }) {
  const [title, setTitle] = useState(chapter?.title ?? ""); const [position, setPosition] = useState(initialPosition); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false); const mutation = useAdminAction();
  async function save() {
    setBusy(true); let uploaded: Awaited<ReturnType<typeof uploadMedia>> | null = null;
    try {
      let duration = chapter?.duration_seconds ?? 0; let path = chapter?.audio_path ?? null;
      if (file) { duration = await audioDuration(file); uploaded = await uploadMedia(file, "audio", bookId); path = uploaded.path; }
      await mutation.mutateAsync({ action: "saveChapter", id: chapter?.id ?? crypto.randomUUID(), book_id: bookId, title, position, duration_seconds: duration, audio_path: path });
      if (!chapter) { setTitle(""); setFile(null); }
    } catch (error) { if (uploaded) await supabase.storage.from("audio").remove([uploaded.path]); toast.error(error instanceof Error ? error.message : "Não foi possível salvar o capítulo."); }
    finally { setBusy(false); }
  }
  return <form onSubmit={e => { e.preventDefault(); void save(); }} className="space-y-4 rounded-xl border border-border bg-card p-5"><h3 className="font-sans text-sm font-semibold">{chapter ? chapter.title : "Adicionar capítulo"}</h3><div className="grid gap-4 sm:grid-cols-[90px_1fr]"><div className="space-y-2"><Label htmlFor={`position-${chapter?.id ?? "new"}`}>Ordem</Label><Input id={`position-${chapter?.id ?? "new"}`} type="number" min={1} required value={position} onChange={e => setPosition(Number(e.target.value))}/></div><div className="space-y-2"><Label htmlFor={`title-${chapter?.id ?? "new"}`}>Título do capítulo</Label><Input id={`title-${chapter?.id ?? "new"}`} required value={title} onChange={e => setTitle(e.target.value)}/></div></div><div className="space-y-2"><Label htmlFor={`audio-${chapter?.id ?? "new"}`}>Arquivo de áudio (até 50 MB)</Label><Input id={`audio-${chapter?.id ?? "new"}`} type="file" accept="audio/*" onChange={e => setFile(e.target.files?.[0] ?? null)}/>{chapter?.audio_path && <p className="text-xs text-muted-foreground">Áudio cadastrado · {Math.round(chapter.duration_seconds)} segundos</p>}</div><div className="flex flex-wrap gap-2"><Button size="sm" disabled={busy || mutation.isPending}>{chapter ? "Salvar capítulo" : <><Plus className="size-4"/>Adicionar capítulo</>}</Button>{chapter?.audio_path && <Button type="button" size="sm" variant="outline" onClick={onEdit}>Editar narrativa</Button>}{chapter && <Button type="button" size="sm" variant="destructive" disabled={busy || mutation.isPending} onClick={() => { if (window.confirm("Excluir este capítulo? Esta ação não pode ser desfeita.")) mutation.mutate({ action: "deleteChapter", id: chapter.id }); }}><Trash2 className="size-4"/>Excluir capítulo</Button>}</div></form>;
}
