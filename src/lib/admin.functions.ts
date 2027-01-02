import { databaseId } from "./identifiers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { adminListSchema, adminActionSchema } from "./admin-schema";
import { verifyAdmin, checked, performAdminAction } from "./admin.server";
import { browserStorageUrl } from "./narrative.server";
import { HOME_BANNER_LIMIT } from "./home-banners";
const statsSchema = z.object({ users: z.number(), books: z.number(), published_books: z.number(), listened_seconds: z.number(), top_books: z.array(z.object({ id: z.string(), title: z.string(), listeners: z.number(), listened_seconds: z.number() })) });
export const getAdminData = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(d => adminListSchema.parse(d)).handler(async ({ data, context }) => {
  const db = context.supabase;
  await verifyAdmin(db, context.userId);
  const from = (data.page - 1) * 20;
  const q = data.q.replace(/[%_]/g, "");
  if (data.section === "overview") return { section: "overview" as const, stats: statsSchema.parse(checked(await db.rpc("admin_stats"))) };
  if (data.section === "books") {
    let query = db.from("books").select("id,title,slug,status,cover_url,duration_seconds,featured", { count: "exact" }).order("created_at", { ascending: false }).order("id");
    if (q) query = query.ilike("title", `%${q}%`);
    const result = await query.range(from, from + 19); checked(result);
    return { section: "books" as const, rows: result.data ?? [], total: result.count ?? 0 };
  }
  if (data.section === "users") {
    let query = db.from("profiles").select("id,display_name,created_at", { count: "exact" }).order("created_at", { ascending: false }).order("id");
    if (q) query = query.ilike("display_name", `%${q}%`);
    const result = await query.range(from, from + 19); const profiles = checked(result) ?? [];
    const ids = profiles.map(p => p.id);
    const roles = ids.length ? checked(await db.from("user_roles").select("user_id,role").in("user_id", ids)) ?? [] : [];
    const blocks = ids.length ? checked(await db.from("user_blocks").select("user_id").in("user_id", ids)) ?? [] : [];
    return { section: "users" as const, rows: profiles.map(p => ({ ...p, isAdmin: roles.some(r => r.user_id === p.id && r.role === "admin"), isBlocked: blocks.some(b => b.user_id === p.id), isSelf: p.id === context.userId })), total: result.count ?? 0 };
  }
  if (data.section === "reviews") {
    let query = db.from("reviews").select("id,rating,comment,hidden,created_at,books(title),profiles(display_name)", { count: "exact" }).order("created_at", { ascending: false }).order("id");
    if (q) query = query.ilike("comment", `%${q}%`);
    const result = await query.range(from, from + 19); checked(result);
    return { section: "reviews" as const, rows: result.data ?? [], total: result.count ?? 0 };
  }
  if (data.section === "comments") {
    let query = db.from("chapter_comments").select("id,body,hidden,created_at,books(title),chapters(title,position),profiles(display_name,username)", { count: "exact" }).order("created_at", { ascending: false }).order("id");
    if (q) query = query.ilike("body", `%${q}%`);
    const result = await query.range(from, from + 19); checked(result);
    return { section: "comments" as const, rows: result.data ?? [], total: result.count ?? 0 };
  }
  if (data.section === "sponsors") {
    let query = db.from("sponsor_banners").select("*", { count: "exact" }).order("created_at", { ascending: false }).order("id");
    if (q) query = query.ilike("name", `%${q}%`);
    const result = await query.range(from, from + 19); const banners = checked(result) ?? [];
    const signed = banners.length ? (await db.storage.from("sponsors").createSignedUrls(banners.map(b => b.image_path), 600)).data ?? [] : [];
    return { section: "sponsors" as const, rows: banners.map(b => { const url = signed.find(s => s.path === b.image_path)?.signedUrl; return { ...b, preview: url ? browserStorageUrl(url) : null }; }), total: result.count ?? 0 };
  }
  if (data.section === "banners") {
    const banners = checked(await db.from("home_banners").select("*").order("position").order("id").limit(HOME_BANNER_LIMIT)) ?? [];
    const paths = banners.flatMap(b => b.image_path ? [b.image_path] : []);
    const signed = paths.length ? (await db.storage.from("home-banners").createSignedUrls(paths, 600)).data ?? [] : [];
    const books = checked(await db.from("books").select("id,title,status").order("title").order("id").limit(500)) ?? [];
    return { section: "banners" as const, rows: banners.map(b => { const url = b.image_path ? signed.find(s => s.path === b.image_path)?.signedUrl : null; return { ...b, preview: url ? browserStorageUrl(url) : null }; }), books };
  }
  let query = db.from(data.section).select("*", { count: "exact" }).order("name").order("id");
  if (q) query = query.ilike("name", `%${q}%`);
  const result = await query.range(from, from + 19); checked(result);
  return { section: "references" as const, rows: (result.data ?? []).map(r => ({ id: r.id, name: r.name, slug: "slug" in r ? r.slug : "", bio: "bio" in r ? r.bio : "" })), total: result.count ?? 0 };
});
export const getAdminBook = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(d => z.object({ id: databaseId }).parse(d)).handler(async ({ data, context }) => {
  const db = context.supabase; await verifyAdmin(db, context.userId);
  const book = checked(await db.from("books").select("*").eq("id", data.id).maybeSingle());
  const chapters = checked(await db.from("chapters").select("*").eq("book_id", data.id).order("position").order("id").limit(200));
  const categories = checked(await db.from("categories").select("id,name").order("name").limit(200));
  const authors = checked(await db.from("authors").select("id,name").order("name").limit(200));
  const narrators = checked(await db.from("narrators").select("id,name").order("name").limit(200));
  const preview = async (reference: string | null | undefined) => {
    const path = reference?.startsWith("/api/public/media/covers/") ? reference.slice("/api/public/media/covers/".length) : null;
    const signed = path ? await db.storage.from("covers").createSignedUrl(path, 300) : null;
    return signed?.data?.signedUrl ? browserStorageUrl(signed.data.signedUrl) : null;
  };
  const [coverPreview, bannerPreview] = await Promise.all([preview(book?.cover_url), preview(book?.banner_url)]);
  return { book, chapters: chapters ?? [], categories: categories ?? [], authors: authors ?? [], narrators: narrators ?? [], coverPreview, bannerPreview };
});
export const adminAction = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator(d => adminActionSchema.parse(d)).handler(async ({ data, context }) => performAdminAction(context.supabase, context.userId, data));
