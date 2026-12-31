import { supabasePublic } from "@/integrations/supabase/client.server";
import { LIST_COLS, toSummary } from "./catalog.server";
import { databaseId } from "./identifiers";
import { COMMENTS_PAGE_SIZE, publicProfileImage, usernameSchema, type CommentsPage, type PublicAuthor, type PublicProfile } from "./profiles";

/**
 * Public face of the people behind visible comments and reviews. The profiles table stays
 * closed to visitors; only these columns leave the server, and only for the given people.
 */
export async function fetchAuthors(ids: string[]): Promise<Map<string, PublicAuthor>> {
  const authors = new Map<string, PublicAuthor>();
  const unique = [...new Set(ids)];
  if (!unique.length) return authors;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin.from("profiles").select("id, display_name, username, avatar_url").in("id", unique);
  if (result.error) throw new Error("Não foi possível carregar os perfis");
  for (const p of result.data) authors.set(p.id, { id: p.id, displayName: p.display_name || "Ouvinte", username: p.username, avatarUrl: publicProfileImage(p.avatar_url, p.id) });
  return authors;
}

const unknownAuthor = (id: string): PublicAuthor => ({ id, displayName: "Ouvinte", username: null, avatarUrl: null });

export async function fetchPublicProfile(username: string): Promise<PublicProfile | null> {
  const name = usernameSchema.safeParse(username.toLowerCase());
  if (!name.success) return null;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const found = await supabaseAdmin.from("profiles").select("id, display_name, username, avatar_url, banner_url, created_at, show_favorites").eq("username", name.data).limit(1).maybeSingle();
  if (found.error) throw new Error("Não foi possível carregar o perfil");
  const p = found.data;
  if (!p) return null;
  const [badges, favorites] = await Promise.all([
    // Awarded badges are not readable by visitors; only this profile's own leave the server.
    supabaseAdmin.from("user_badges").select("awarded_at, badges(id, name, description, icon)").eq("user_id", p.id).order("awarded_at").limit(100),
    // Favorites are private rows; they leave the server only while their owner chooses to show them.
    p.show_favorites ? supabaseAdmin.from("favorites").select("book_id").eq("user_id", p.id).order("created_at", { ascending: false }).limit(24) : null,
  ]);
  if (badges.error || favorites?.error) throw new Error("Não foi possível carregar o perfil");
  const bookIds = favorites?.data?.map(f => f.book_id) ?? [];
  const books = bookIds.length ? await supabasePublic.from("book_listing").select(LIST_COLS).in("id", bookIds).eq("status", "published") : null;
  if (books?.error) throw new Error("Não foi possível carregar o perfil");
  const summaries = new Map((books?.data ?? []).map(b => [b.id, toSummary(b)]));
  return {
    id: p.id,
    displayName: p.display_name || "Ouvinte",
    username: p.username,
    avatarUrl: publicProfileImage(p.avatar_url, p.id),
    bannerUrl: publicProfileImage(p.banner_url, p.id),
    joinedAt: p.created_at,
    showFavorites: p.show_favorites,
    badges: badges.data.flatMap(b => b.badges ? [{ id: b.badges.id, name: b.badges.name, description: b.badges.description, icon: b.badges.icon, awardedAt: b.awarded_at }] : []),
    favorites: bookIds.flatMap(id => { const b = summaries.get(id); return b ? [b] : []; }),
  };
}

export async function fetchChapterComments(chapterId: string, before: string | undefined): Promise<CommentsPage> {
  const empty: CommentsPage = { comments: [], total: 0, nextCursor: null };
  if (!databaseId.safeParse(chapterId).success) return empty;
  const cursor = before && !Number.isNaN(Date.parse(before)) ? before : undefined;
  // Visitors' access rules already limit this to visible comments of published books.
  let query = supabasePublic.from("chapter_comments").select("id, user_id, body, created_at", cursor ? {} : { count: "exact" }).eq("chapter_id", chapterId).eq("hidden", false).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(COMMENTS_PAGE_SIZE + 1);
  if (cursor) query = query.lt("created_at", cursor);
  const result = await query;
  if (result.error) { console.error("[comments] could not load chapter comments"); throw new Error("Não foi possível carregar os comentários"); }
  const rows = result.data.slice(0, COMMENTS_PAGE_SIZE);
  const authors = await fetchAuthors(rows.map(r => r.user_id));
  const last = rows[rows.length - 1];
  return {
    comments: rows.map(r => ({ id: r.id, body: r.body, createdAt: r.created_at, author: authors.get(r.user_id) ?? unknownAuthor(r.user_id) })),
    total: cursor ? null : result.count ?? rows.length,
    nextCursor: result.data.length > COMMENTS_PAGE_SIZE && last ? last.created_at : null,
  };
}
