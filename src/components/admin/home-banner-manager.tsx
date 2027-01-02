import { useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { DEFAULT_HOME_BANNER_TEXT, HOME_BANNER_BUTTONS, HOME_BANNER_LAYOUTS, homeBannerSchema, normalizeHomeBanner, splitHighlight, type HomeBannerButton, type HomeBannerLayout } from "@/lib/home-banners";
import { useAdminAction } from "./admin-controls";
import { imageSize } from "./sponsor-manager";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
export type HomeBannerAdminRow = Database["public"]["Tables"]["home_banners"]["Row"] & { preview: string | null };
export type BannerBookOption = { id: string; title: string; status: string };
const NO_BOOK = "none";
const layoutOf = (v: string | undefined): HomeBannerLayout => HOME_BANNER_LAYOUTS.find(l => l.id === v)?.id ?? "cover";
const buttonOf = (v: string | undefined): HomeBannerButton => HOME_BANNER_BUTTONS.find(b => b.id === v)?.id ?? "catalog";
export function HomeBannerForm({ initial, books, onClose }: { initial: HomeBannerAdminRow | null; books: BannerBookOption[]; onClose: () => void }) {
  const d = DEFAULT_HOME_BANNER_TEXT;
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [layout, setLayout] = useState<HomeBannerLayout>(layoutOf(initial?.layout));
  const [bookId, setBookId] = useState<string | null>(initial?.book_id ?? null);
  const [eyebrow, setEyebrow] = useState(initial?.eyebrow ?? d.eyebrow);
  const [title, setTitle] = useState(initial?.title ?? d.title);
  const [highlight, setHighlight] = useState(initial?.title_highlight ?? d.title_highlight);
  const [body, setBody] = useState(initial?.body ?? d.body);
  const [footnote, setFootnote] = useState(initial?.footnote ?? d.footnote);
  const [sideLabel, setSideLabel] = useState(initial?.side_label ?? d.side_label);
  const [coverLabel, setCoverLabel] = useState(initial?.cover_label ?? d.cover_label);
  const [buttonLabel, setButtonLabel] = useState(initial?.button_label ?? d.button_label);
  const [buttonKind, setButtonKind] = useState<HomeBannerButton>(buttonOf(initial?.button_kind));
  const [link, setLink] = useState(initial?.button_url ?? "");
  const [showSample, setShowSample] = useState(initial?.show_sample ?? true);
  const [active, setActive] = useState(initial?.active ?? true);
  const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  const mutation = useAdminAction(onClose);
  const preview = splitHighlight(title, highlight);
  async function submit() {
    setBusy(true); let uploaded: string | null = null; let reported = false;
    try {
      let image = initial?.image_path && initial.image_width && initial.image_height ? { path: initial.image_path, width: initial.image_width, height: initial.image_height } : null;
      const draft = { id, active, layout, eyebrow, title, title_highlight: highlight, body, footnote, side_label: sideLabel, cover_label: coverLabel, button_label: buttonLabel, button_kind: buttonKind, button_url: buttonKind === "link" ? link : null, book_id: bookId, show_sample: showSample };
      // Check the texts and the link before sending a file that would be left behind.
      const checkedDraft = homeBannerSchema.safeParse({ ...draft, image_path: "pending", image_width: 1, image_height: 1 });
      if (!checkedDraft.success) throw new Error(checkedDraft.error.issues[0]?.path[0] === "button_url" ? "Informe um link completo começando com https://" : "Confira os textos do banner: o título é obrigatório e cada campo tem um limite de tamanho.");
      if (layout === "image" && !file && !image) throw new Error("Envie a imagem de fundo do banner.");
      normalizeHomeBanner(checkedDraft.data);
      if (file) {
        if (!file.type.startsWith("image/") || file.size > 10 * 1024 * 1024) throw new Error("Selecione uma imagem de até 10 MB.");
        const size = await imageSize(file); const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
        const path = `${id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("home-banners").upload(path, file, { contentType: file.type, upsert: false });
        if (error) throw new Error("Não foi possível enviar a imagem. Confira o tamanho e tente novamente.");
        uploaded = path; image = { path, ...size };
      }
      await mutation.mutateAsync({ action: "saveHomeBanner", ...checkedDraft.data, image_path: image?.path ?? null, image_width: image?.width ?? null, image_height: image?.height ?? null }).catch((e: unknown) => { reported = true; throw e; });
    } catch (e) {
      if (uploaded) await supabase.storage.from("home-banners").remove([uploaded]);
      if (!reported) toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally { setBusy(false); }
  }
  return <form aria-label="Banner da página inicial" onSubmit={e => { e.preventDefault(); void submit(); }} className="space-y-5 rounded-xl border border-primary/30 bg-card p-5">
    <h3 className="text-xl">{initial ? "Editar banner" : "Novo banner"}</h3>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="hb-layout">Estilo</Label><Select value={layout} onValueChange={v => setLayout(layoutOf(v))}><SelectTrigger id="hb-layout"><SelectValue/></SelectTrigger><SelectContent>{HOME_BANNER_LAYOUTS.map(l => <SelectItem key={l.id} value={l.id}>{l.label}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">{layout === "cover" ? "Textos à esquerda e a capa do livro à direita." : "Uma imagem sua ocupa o banner inteiro, com os textos por cima."}</p></div>
      <div className="space-y-2"><Label htmlFor="hb-book">Livro do banner</Label><Select value={bookId ?? NO_BOOK} onValueChange={v => setBookId(v === NO_BOOK ? null : v)}><SelectTrigger id="hb-book"><SelectValue/></SelectTrigger><SelectContent><SelectItem value={NO_BOOK}>{layout === "cover" ? "Livro em destaque do catálogo (automático)" : "Nenhum livro"}</SelectItem>{books.map(b => <SelectItem key={b.id} value={b.id}>{b.title}{b.status === "published" ? "" : " (rascunho)"}</SelectItem>)}</SelectContent></Select><p className="text-xs text-muted-foreground">Traz a capa, o nome e a amostra do livro. Rascunhos só aparecem depois de publicados.</p></div>
      {layout === "image" && <div className="space-y-2 sm:col-span-2"><Label htmlFor="hb-image">Imagem de fundo</Label>{initial?.preview && !file && <img src={initial.preview} alt="Imagem atual do banner" width={initial.image_width ?? 1920} height={initial.image_height ?? 1080} className="max-h-40 w-full rounded-lg object-cover"/>}<Input id="hb-image" type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] ?? null)}/><p className="text-xs text-muted-foreground">Formato largo, como 1920 × 1080, até 10 MB. Os textos ficam à esquerda no computador e embaixo no celular, então deixe o assunto principal da imagem mais à direita e acima.{initial?.image_path ? " Deixe vazio para manter a atual." : ""}</p></div>}
      <div className="space-y-2"><Label htmlFor="hb-eyebrow">Selo de cima</Label><Input id="hb-eyebrow" maxLength={80} value={eyebrow} onChange={e => setEyebrow(e.target.value)}/></div>
      <div className="space-y-2"><Label htmlFor="hb-highlight">Trecho do título em destaque</Label><Input id="hb-highlight" maxLength={80} value={highlight} onChange={e => setHighlight(e.target.value)}/><p className="text-xs text-muted-foreground">{highlight && !preview.match ? "Esse trecho não aparece no título." : "Copie uma parte do título para ela ganhar a cor de destaque."}</p></div>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="hb-title">Título</Label><Textarea id="hb-title" required rows={2} maxLength={160} value={title} onChange={e => setTitle(e.target.value)}/><p className="text-xs text-muted-foreground">Use Enter para quebrar a linha.</p></div>
      <div className="space-y-2 sm:col-span-2"><Label htmlFor="hb-body">Texto de apoio</Label><Textarea id="hb-body" rows={3} maxLength={400} value={body} onChange={e => setBody(e.target.value)}/></div>
      <div className="space-y-2"><Label htmlFor="hb-button">Texto do botão</Label><Input id="hb-button" maxLength={40} value={buttonLabel} onChange={e => setButtonLabel(e.target.value)}/><p className="text-xs text-muted-foreground">Deixe vazio para não mostrar o botão.</p></div>
      <div className="space-y-2"><Label htmlFor="hb-target">O botão leva para</Label><Select value={buttonKind} onValueChange={v => setButtonKind(buttonOf(v))}><SelectTrigger id="hb-target"><SelectValue/></SelectTrigger><SelectContent>{HOME_BANNER_BUTTONS.map(b => <SelectItem key={b.id} value={b.id}>{b.label}</SelectItem>)}</SelectContent></Select></div>
      {buttonKind === "link" && <div className="space-y-2 sm:col-span-2"><Label htmlFor="hb-link">Link externo</Label><Input id="hb-link" type="url" maxLength={500} placeholder="https://" value={link} onChange={e => setLink(e.target.value)}/><p className="text-xs text-muted-foreground">Abre em outra aba. Só são aceitos links com https.</p></div>}
      <div className="space-y-2"><Label htmlFor="hb-footnote">Frase de rodapé</Label><Input id="hb-footnote" maxLength={120} value={footnote} onChange={e => setFootnote(e.target.value)}/></div>
      <div className="space-y-2"><Label htmlFor="hb-side">Rótulo ao lado da capa</Label><Input id="hb-side" maxLength={60} value={sideLabel} onChange={e => setSideLabel(e.target.value)}/></div>
      {layout === "cover" && <div className="space-y-2"><Label htmlFor="hb-cover">Rótulo sobre a capa</Label><Input id="hb-cover" maxLength={40} value={coverLabel} onChange={e => setCoverLabel(e.target.value)}/></div>}
    </div>
    <p className="text-xs text-muted-foreground">Qualquer texto deixado vazio simplesmente não aparece no banner.</p>
    <div className="flex flex-wrap gap-x-8 gap-y-3"><div className="flex items-center gap-3"><Switch id="hb-sample" checked={showSample} onCheckedChange={setShowSample}/><Label htmlFor="hb-sample">Mostrar “Ouvir uma amostra”</Label></div><div className="flex items-center gap-3"><Switch id="hb-active" checked={active} onCheckedChange={setActive}/><Label htmlFor="hb-active">Mostrar no site</Label></div></div>
    <div className="flex gap-3"><Button disabled={busy || mutation.isPending}><ImagePlus className="size-4"/>Salvar banner</Button><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button></div>
  </form>;
}
export function HomeBannerList({ rows, books, onEdit }: { rows: HomeBannerAdminRow[]; books: BannerBookOption[]; onEdit: (row: HomeBannerAdminRow) => void }) {
  const mutation = useAdminAction();
  function move(index: number, by: number) {
    const ids = rows.map(r => r.id); const from = ids[index]; const to = ids[index + by];
    if (!from || !to) return;
    ids[index] = to; ids[index + by] = from;
    mutation.mutate({ action: "reorderHomeBanners", ids });
  }
  return <div className="space-y-3">{rows.map((b, i) => { const book = books.find(k => k.id === b.book_id); const name = b.title.replace(/\s+/g, " "); return <div key={b.id} data-testid={`home-banner-row-${b.id}`} className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-[auto_180px_minmax(0,1fr)_auto] sm:items-center">
    <div className="flex gap-1 sm:flex-col"><Button size="icon" variant="ghost" className="size-8" aria-label={`Subir “${name}”`} disabled={i === 0 || mutation.isPending} onClick={() => move(i, -1)}><ArrowUp className="size-4"/></Button><Button size="icon" variant="ghost" className="size-8" aria-label={`Descer “${name}”`} disabled={i === rows.length - 1 || mutation.isPending} onClick={() => move(i, 1)}><ArrowDown className="size-4"/></Button></div>
    <div className="overflow-hidden rounded-lg bg-secondary">{b.layout === "image" && b.preview ? <img src={b.preview} alt="" width={b.image_width ?? 1920} height={b.image_height ?? 1080} loading="lazy" className="h-24 w-full object-cover"/> : <div className="flex h-24 items-center justify-center px-3 text-center text-[11px] text-muted-foreground">Capa do livro</div>}</div>
    <div className="min-w-0"><p className="truncate text-sm font-semibold">{name}</p><p className="mt-1 text-xs text-muted-foreground"><span className={b.active ? "text-primary" : ""}>{b.active ? "No ar" : "Pausado"}</span> · {i + 1}º na ordem · {HOME_BANNER_LAYOUTS.find(l => l.id === b.layout)?.label ?? b.layout}</p><p className="mt-1 truncate text-xs text-muted-foreground">{book ? `Livro: ${book.title}${book.status === "published" ? "" : " (rascunho, ainda não aparece)"}` : b.layout === "cover" ? "Livro: destaque do catálogo" : "Sem livro"}</p></div>
    <div className="flex shrink-0 flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => onEdit(b)}><Pencil className="size-3"/>Editar</Button><Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ action: "setHomeBannerActive", id: b.id, active: !b.active })}>{b.active ? "Pausar" : "Colocar no ar"}</Button><Button size="icon" variant="ghost" aria-label={`Excluir banner “${name}”`} disabled={mutation.isPending} onClick={() => { if (window.confirm(`Excluir o banner “${name}”?`)) mutation.mutate({ action: "deleteHomeBanner", id: b.id }); }}><Trash2 className="size-4 text-destructive"/></Button></div>
  </div>; })}</div>;
}
