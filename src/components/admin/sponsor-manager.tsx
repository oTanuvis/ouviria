import { useState } from "react";
import { toast } from "sonner";
import { ExternalLink, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SPONSOR_PLACEMENTS, sponsorLinkSchema, type SponsorPlacement } from "@/lib/sponsors";
import { useAdminAction } from "./admin-controls";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
export type SponsorRow = { id: string; name: string; link_url: string; image_path: string; image_width: number; image_height: number; placement: string; active: boolean; preview: string | null };
const placementLabel = (id: string) => SPONSOR_PLACEMENTS.find(p => p.id === id)?.label ?? id;
export async function imageSize(file: File) {
  const url = URL.createObjectURL(file);
  try { return await new Promise<{ width: number; height: number }>((resolve, reject) => { const img = new Image(); img.onload = () => img.naturalWidth && img.naturalHeight ? resolve({ width: img.naturalWidth, height: img.naturalHeight }) : reject(new Error("A imagem não pôde ser lida.")); img.onerror = () => reject(new Error("A imagem não pôde ser lida.")); img.src = url; }); }
  finally { URL.revokeObjectURL(url); }
}
export function SponsorForm({ initial, onClose }: { initial: SponsorRow | null; onClose: () => void }) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [name, setName] = useState(initial?.name ?? ""); const [link, setLink] = useState(initial?.link_url ?? "");
  const [placement, setPlacement] = useState<SponsorPlacement>(SPONSOR_PLACEMENTS.find(p => p.id === initial?.placement)?.id ?? "home");
  const [active, setActive] = useState(initial?.active ?? true); const [file, setFile] = useState<File | null>(null); const [busy, setBusy] = useState(false);
  const mutation = useAdminAction(onClose);
  async function submit() {
    const parsedLink = sponsorLinkSchema.safeParse(link);
    if (!parsedLink.success) { toast.error("Informe um link completo começando com https://"); return; }
    if (!file && !initial) { toast.error("Escolha a imagem do banner."); return; }
    setBusy(true); let uploaded: string | null = null; let reported = false;
    try {
      let image = initial ? { path: initial.image_path, width: initial.image_width, height: initial.image_height } : null;
      if (file) {
        if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) throw new Error("Selecione uma imagem de até 5 MB.");
        const size = await imageSize(file); const ext = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || "jpg";
        const path = `${id}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage.from("sponsors").upload(path, file, { contentType: file.type, upsert: false });
        if (error) throw new Error("Não foi possível enviar a imagem. Confira o tamanho e tente novamente.");
        uploaded = path; image = { path, ...size };
      }
      if (!image) throw new Error("Escolha a imagem do banner.");
      await mutation.mutateAsync({ action: "saveSponsor", id, name, link_url: parsedLink.data, placement, active, image_path: image.path, image_width: image.width, image_height: image.height }).catch((e: unknown) => { reported = true; throw e; });
    } catch (e) {
      if (uploaded) await supabase.storage.from("sponsors").remove([uploaded]);
      if (!reported) toast.error(e instanceof Error ? e.message : "Não foi possível salvar.");
    } finally { setBusy(false); }
  }
  return <form aria-label="Banner de patrocínio" onSubmit={e => { e.preventDefault(); void submit(); }} className="space-y-4 rounded-xl border border-primary/30 bg-card p-5">
    <h3 className="text-xl">{initial ? "Editar banner" : "Novo banner"}</h3>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><Label htmlFor="sponsor-name">Patrocinador</Label><Input id="sponsor-name" required maxLength={120} placeholder="Nome do site parceiro" value={name} onChange={e => setName(e.target.value)}/></div>
      <div className="space-y-2"><Label htmlFor="sponsor-link">Link de destino</Label><Input id="sponsor-link" required type="url" maxLength={500} placeholder="https://" value={link} onChange={e => setLink(e.target.value)}/></div>
      <div className="space-y-2"><Label htmlFor="sponsor-placement">Onde aparece</Label><Select value={placement} onValueChange={v => { const p = SPONSOR_PLACEMENTS.find(p => p.id === v); if (p) setPlacement(p.id); }}><SelectTrigger id="sponsor-placement"><SelectValue/></SelectTrigger><SelectContent>{SPONSOR_PLACEMENTS.map(p => <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="sponsor-image">Imagem do banner</Label><Input id="sponsor-image" type="file" accept="image/*" onChange={e => setFile(e.target.files?.[0] ?? null)}/><p className="text-xs text-muted-foreground">Formato largo, como 1200 × 300, até 5 MB.{initial ? " Deixe vazio para manter a atual." : ""}</p></div>
    </div>
    <div className="flex items-center gap-3"><Switch id="sponsor-active" checked={active} onCheckedChange={setActive}/><Label htmlFor="sponsor-active">Mostrar no site</Label></div>
    <div className="flex gap-3"><Button disabled={busy || mutation.isPending}><ImagePlus className="size-4"/>Salvar banner</Button><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button></div>
  </form>;
}
export function SponsorList({ rows, onEdit }: { rows: SponsorRow[]; onEdit: (row: SponsorRow) => void }) {
  const mutation = useAdminAction();
  return <div className="space-y-3">{rows.map(b => <div key={b.id} data-testid={`sponsor-row-${b.id}`} className="grid gap-4 rounded-xl border border-border bg-card p-4 sm:grid-cols-[220px_minmax(0,1fr)_auto] sm:items-center">
    <div className="overflow-hidden rounded-lg bg-secondary">{b.preview ? <img src={b.preview} alt={`Banner de ${b.name}`} width={b.image_width} height={b.image_height} loading="lazy" className="max-h-28 w-full object-cover"/> : <div className="h-16"/>}</div>
    <div className="min-w-0"><p className="truncate text-sm font-semibold">{b.name}</p><p className="mt-1 text-xs text-muted-foreground"><span className={b.active ? "text-primary" : ""}>{b.active ? "No ar" : "Pausado"}</span> · {placementLabel(b.placement)}</p><a href={b.link_url} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-w-0 items-center gap-1 text-xs text-muted-foreground hover:text-primary"><ExternalLink className="size-3 shrink-0"/><span className="truncate">{b.link_url}</span></a></div>
    <div className="flex shrink-0 flex-wrap gap-2"><Button size="sm" variant="outline" onClick={() => onEdit(b)}><Pencil className="size-3"/>Editar</Button><Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => mutation.mutate({ action: "saveSponsor", id: b.id, name: b.name, link_url: b.link_url, placement: SPONSOR_PLACEMENTS.find(p => p.id === b.placement)?.id ?? "home", active: !b.active, image_path: b.image_path, image_width: b.image_width, image_height: b.image_height })}>{b.active ? "Pausar" : "Colocar no ar"}</Button><Button size="icon" variant="ghost" aria-label={`Excluir banner de ${b.name}`} disabled={mutation.isPending} onClick={() => { if (window.confirm(`Excluir o banner de “${b.name}”?`)) mutation.mutate({ action: "deleteSponsor", id: b.id }); }}><Trash2 className="size-4 text-destructive"/></Button></div>
  </div>)}</div>;
}
