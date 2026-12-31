import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, ExternalLink, Headphones } from "lucide-react";
import { pageMeta } from "@/lib/meta";
import { useAuth } from "@/hooks/use-auth";
import { useLibrary } from "@/hooks/use-library";
import { supabase } from "@/integrations/supabase/client";
import { mediaUrl, formatDate } from "@/lib/format";
import { USERNAME_CHANGE_DAYS, formatJoined, nextUsernameChange, normalizeUsername, profileErrorMessage, profileImagePath, usernameSchema } from "@/lib/profiles";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/perfil")({ head: () => pageMeta("Meu perfil", "Seu nome, nome de usuário, foto, banner e histórico de audição na Ouviria."), component: Profile });

const MAX_IMAGE = 5 * 1024 * 1024;

function Profile() {
  const auth = useAuth(); const qc = useQueryClient(); const library = useLibrary(); const account = auth.account;
  const [name, setName] = useState<string | null>(null); const [handle, setHandle] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null); const [banner, setBanner] = useState<File | null>(null); const [removeBanner, setRemoveBanner] = useState(false);
  const [showFavorites, setShowFavorites] = useState<boolean | null>(null);
  const [current, setCurrent] = useState(""); const [password, setPassword] = useState(""); const [busy, setBusy] = useState(false);
  const lockedUntil = nextUsernameChange(account?.usernameChangedAt ?? null);
  const username = handle ?? account?.username ?? "";

  const mutation = useMutation({
    mutationFn: async () => {
      const user = auth.user;
      if (!user || !account) throw new Error("Entre novamente");
      const wanted = normalizeUsername(username);
      if (wanted !== account.username && !usernameSchema.safeParse(wanted).success) throw new Error("Use de 3 a 20 letras minúsculas, números ou _ no nome de usuário.");
      const uploaded: string[] = [];
      const upload = async (file: File) => {
        if (!file.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem");
        if (file.size > MAX_IMAGE) throw new Error("Escolha uma imagem de até 5 MB");
        const extension = (file.name.split(".").pop() ?? "").replace(/[^a-zA-Z0-9]/g, "").slice(0, 5) || "jpg";
        const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
        const r = await supabase.storage.from("avatars").upload(path, file);
        if (r.error) throw new Error("Não foi possível enviar a imagem");
        uploaded.push(path);
        return mediaUrl("avatars", path);
      };
      try {
        const avatar = photo ? await upload(photo) : account.avatarReference;
        const bannerReference = banner ? await upload(banner) : removeBanner ? null : account.bannerReference;
        const r = await supabase.from("profiles").update({
          display_name: (name ?? account.displayName).trim(),
          avatar_url: avatar,
          banner_url: bannerReference,
          show_favorites: showFavorites ?? account.showFavorites,
          ...(wanted !== account.username ? { username: wanted } : {}),
          updated_at: new Date().toISOString(),
        }).eq("id", user.id);
        if (r.error) throw new Error(profileErrorMessage(r.error));
        // Images no longer shown on the profile are deleted from the person's folder.
        const stale = [avatar !== account.avatarReference ? account.avatarReference : null, bannerReference !== account.bannerReference ? account.bannerReference : null]
          .flatMap(reference => { const path = profileImagePath(reference, user.id); return path ? [path] : []; });
        if (stale.length) await supabase.storage.from("avatars").remove(stale);
      } catch (error) {
        if (uploaded.length) await supabase.storage.from("avatars").remove(uploaded);
        throw error;
      }
    },
    onSuccess: async () => {
      toast.success("Perfil atualizado");
      setPhoto(null); setBanner(null); setRemoveBanner(false); setHandle(null); setName(null); setShowFavorites(null);
      await qc.invalidateQueries({ queryKey: ["me", "account"] });
      void qc.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: e => toast.error(e.message),
  });

  return <div className="mx-auto max-w-3xl">
    <h1 className="text-4xl">Meu perfil<span className="text-primary">.</span></h1>
    <section className="mt-7 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="aspect-[3/1] max-h-48 w-full bg-secondary">{account?.bannerUrl && !removeBanner && <img src={account.bannerUrl} alt="Seu banner" className="size-full object-cover"/>}</div>
      <div className="p-6">
        <div className="-mt-16 mb-6 flex flex-wrap items-end gap-4">
          <UserAvatar name={account?.displayName ?? ""} url={account?.avatarUrl ?? null} className="size-20 text-2xl ring-4 ring-card"/>
          <div className="min-w-0 flex-1 pt-10"><p className="truncate text-lg font-semibold">{account?.displayName}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{account?.username ? `@${account.username} · ` : ""}{auth.user?.email}</p>{account?.joinedAt && <p className="mt-1 text-[11px] text-muted-foreground">Na Ouviria desde {formatJoined(account.joinedAt)}</p>}{auth.isAdmin && <p className="mt-1 text-[10px] text-primary">Administrador</p>}</div>
          {account?.username && <Button asChild variant="outline" size="sm" className="rounded-full"><Link to="/u/$username" params={{ username: account.username }}><ExternalLink/>Ver perfil público</Link></Button>}
        </div>
        <form onSubmit={e => { e.preventDefault(); mutation.mutate(); }} className="space-y-5">
          <div className="space-y-2"><Label htmlFor="profile-name">Nome de exibição</Label><Input id="profile-name" value={name ?? account?.displayName ?? ""} onChange={e => setName(e.target.value)} required maxLength={80}/></div>
          <div className="space-y-2">
            <Label htmlFor="profile-username">Nome de usuário</Label>
            <div className="flex items-center rounded-md border border-input bg-transparent focus-within:ring-3 focus-within:ring-ring/50"><span className="pl-3 text-sm text-muted-foreground">@</span><Input id="profile-username" value={username} onChange={e => setHandle(normalizeUsername(e.target.value))} disabled={!!lockedUntil} required minLength={3} maxLength={20} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="profile-username-hint" className="border-0 pl-1 shadow-none focus-visible:ring-0"/></div>
            <p id="profile-username-hint" className="text-xs text-muted-foreground">{lockedUntil ? `Você trocou há pouco tempo. Nova troca liberada em ${formatDate(lockedUntil.toISOString())}.` : `É único e aparece no endereço do seu perfil. Depois de trocar, a próxima troca só é liberada em ${USERNAME_CHANGE_DAYS} dias.`}</p>
          </div>
          <div className="space-y-2"><Label htmlFor="profile-photo">Foto de perfil (até 5 MB)</Label><Input id="profile-photo" type="file" accept="image/*" onChange={e => setPhoto(e.target.files?.[0] ?? null)}/></div>
          <div className="space-y-2"><Label htmlFor="profile-banner">Banner do perfil (até 5 MB)</Label><Input id="profile-banner" type="file" accept="image/*" onChange={e => { setBanner(e.target.files?.[0] ?? null); setRemoveBanner(false); }}/><p className="text-xs text-muted-foreground">Imagem larga, como 1600 × 400. As bordas podem ser cortadas no celular.</p>{account?.bannerReference && !banner && <label className="flex items-center gap-2 text-xs text-muted-foreground"><input type="checkbox" checked={removeBanner} onChange={e => setRemoveBanner(e.target.checked)} className="size-4 accent-primary"/>Remover o banner atual</label>}</div>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-xl border border-border p-4"><div><Label htmlFor="profile-favorites">Mostrar meus favoritos no perfil</Label><p className="mt-1 text-xs text-muted-foreground">As obras que você marcou com o coração aparecem para quem visitar seu perfil.</p></div><Switch id="profile-favorites" checked={showFavorites ?? account?.showFavorites ?? true} onCheckedChange={setShowFavorites}/></div>
          <Button disabled={mutation.isPending || !account}>Salvar perfil</Button>
        </form>
      </div>
    </section>
    <section className="mt-7 rounded-2xl border border-border bg-card p-6"><h2 className="mb-4 text-2xl">Alterar senha</h2><form className="space-y-4" onSubmit={async e => { e.preventDefault(); setBusy(true); const r = await supabase.auth.updateUser({ password, current_password: current }); setBusy(false); if (r.error) toast.error("Não foi possível alterar a senha. Confira sua senha atual."); else { toast.success("Senha alterada"); setCurrent(""); setPassword(""); } }}><div className="space-y-2"><Label htmlFor="current-password">Senha atual</Label><Input id="current-password" autoComplete="current-password" type="password" value={current} onChange={e => setCurrent(e.target.value)} required/></div><div className="space-y-2"><Label htmlFor="profile-new-password">Nova senha</Label><Input id="profile-new-password" autoComplete="new-password" type="password" minLength={8} value={password} onChange={e => setPassword(e.target.value)} required/></div><Button variant="outline" disabled={busy}>Alterar senha</Button></form></section>
    <section className="mt-9"><h2 className="mb-4 text-2xl">Histórico de audição</h2>{library.data?.progress.length ? <div className="space-y-3">{library.data.progress.map(p => <Link key={p.book.id} to="/livro/$slug" params={{ slug: p.book.slug }} className="flex items-center justify-between gap-4 rounded-xl bg-card p-4"><div className="flex min-w-0 items-center gap-3">{p.completed ? <CheckCircle2 className="size-4 shrink-0 text-primary"/> : <Headphones className="size-4 shrink-0 text-primary"/>}<div className="min-w-0"><p className="truncate text-sm font-semibold">{p.book.title}</p><p className="mt-1 text-xs text-muted-foreground">{p.completed ? "Concluído" : `${p.progressPercent}% ouvido`}</p></div></div><span className="shrink-0 text-[10px] text-muted-foreground">{formatDate(p.updatedAt)}</span></Link>)}</div> : <p className="text-sm text-muted-foreground">Seu histórico aparece aqui depois que você começar a ouvir.</p>}</section>
  </div>;
}
