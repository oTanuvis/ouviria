import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { Award, CalendarDays, Heart, Pencil } from "lucide-react";
import { getPublicProfile } from "@/lib/profiles.functions";
import { formatJoined } from "@/lib/profiles";
import { pageMeta } from "@/lib/meta";
import { useAuth } from "@/hooks/use-auth";
import { BookCard } from "@/components/book-card";
import { UserAvatar } from "@/components/user-avatar";
import { PageError, PageNotFound } from "@/components/page-state";
import { Button } from "@/components/ui/button";

export const profileOptions = (username: string) => queryOptions({ queryKey: ["profile", username.toLowerCase()], queryFn: async () => { const profile = await getPublicProfile({ data: { username } }); if (!profile) throw notFound(); return profile; }, staleTime: 30_000 });

export const Route = createFileRoute("/u/$username")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(profileOptions(params.username)),
  head: ({ loaderData }) => loaderData
    ? pageMeta(`${loaderData.displayName} (@${loaderData.username ?? ""})`, `Perfil de ${loaderData.displayName} na Ouviria: emblemas e histórias favoritas.`)
    : { meta: [...pageMeta("Perfil", "Perfil de ouvinte na Ouviria.").meta, { name: "robots", content: "noindex" }] },
  component: ProfilePage,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
});

function ProfilePage() {
  const { username } = Route.useParams();
  const { data: profile } = useSuspenseQuery(profileOptions(username));
  const auth = useAuth();
  const own = auth.user?.id === profile.id;
  return <div className="mx-auto max-w-5xl">
    <section data-testid="profile-header">
      <div className="aspect-[3/1] max-h-72 w-full overflow-hidden rounded-2xl border border-border bg-secondary sm:aspect-[4/1]">
        {profile.bannerUrl && <img data-testid="profile-banner" src={profile.bannerUrl} alt="" width={1600} height={400} fetchPriority="high" className="size-full object-cover"/>}
      </div>
      <div className="relative -mt-12 flex flex-col gap-4 px-4 sm:-mt-14 sm:flex-row sm:items-end sm:gap-6 sm:px-8">
        <UserAvatar name={profile.displayName} url={profile.avatarUrl} className="size-24 text-3xl ring-4 ring-background sm:size-32 sm:text-4xl"/>
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] items-end gap-3 sm:pb-1">
          <div className="min-w-0">
            <h1 className="truncate text-3xl sm:text-4xl">{profile.displayName}</h1>
            <p className="mt-1 truncate text-sm text-muted-foreground">@{profile.username}</p>
          </div>
          {own && <Button asChild variant="outline" size="sm" className="shrink-0 rounded-full"><Link to="/perfil"><Pencil/>Editar perfil</Link></Button>}
        </div>
      </div>
      <p data-testid="profile-joined" className="mt-5 flex items-center gap-2 px-4 text-xs text-muted-foreground sm:px-8"><CalendarDays className="size-4 shrink-0 text-primary"/>Na Ouviria desde {formatJoined(profile.joinedAt)}</p>
    </section>

    <section className="mt-10">
      <h2 className="flex items-center gap-2 text-2xl"><Award className="size-5 text-primary"/>Emblemas</h2>
      {profile.badges.length
        ? <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{profile.badges.map(b => <li key={b.id} className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-2xl border border-border bg-card p-4"><span className="flex size-10 items-center justify-center rounded-full bg-primary/15 text-primary"><Award className="size-5"/></span><div className="min-w-0"><p className="truncate text-sm font-semibold">{b.name}</p>{b.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{b.description}</p>}</div></li>)}</ul>
        : <p className="mt-4 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">{own ? "Você ainda não tem emblemas. Eles chegam em breve." : "Ainda sem emblemas por aqui."}</p>}
    </section>

    {(profile.showFavorites || own) && <section className="mt-10">
      <h2 className="flex items-center gap-2 text-2xl"><Heart className="size-5 text-primary"/>Obras de que gosta</h2>
      {!profile.showFavorites
        ? <p className="mt-4 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">Seus favoritos estão escondidos do perfil. Você pode mostrá-los em Editar perfil.</p>
        : profile.favorites.length
          ? <div className="mt-5 grid grid-cols-2 gap-5 sm:grid-cols-3 lg:grid-cols-5">{profile.favorites.map(b => <BookCard key={b.id} book={b}/>)}</div>
          : <p className="mt-4 rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">{own ? "Toque no coração de um livro para ele aparecer aqui." : "Nenhuma obra favorita por enquanto."}</p>}
    </section>}
  </div>;
}
