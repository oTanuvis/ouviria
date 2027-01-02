import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { assertSponsorImage } from "./sponsors";
import { HOME_BANNER_LIMIT, normalizeHomeBanner } from "./home-banners";
import { assertNotSelf, assertMediaPath, type AdminAction } from "./admin-schema";
export async function verifyAdmin(client: SupabaseClient<Database>, userId: string) {
  const result = await client.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (result.error || result.data !== true) throw new Error("Acesso exclusivo para administradores.");
}
export function checked<T>(result: { data: T; error: { message: string } | null }): T {
  if (result.error) throw new Error("Não foi possível concluir a operação. Confira os dados e tente novamente.");
  return result.data;
}
export async function performAdminAction(client: SupabaseClient<Database>, userId: string, data: AdminAction) {
  await verifyAdmin(client, userId);
  switch (data.action) {
    case "saveBook": {
      const existing = checked(await client.from("books").select("cover_url,sample_url,banner_url").eq("id", data.id).maybeSingle());
      if (data.cover_url !== existing?.cover_url) assertMediaPath(data.cover_url, "covers", data.id);
      if (data.sample_url !== existing?.sample_url) assertMediaPath(data.sample_url, "samples", data.id);
      // The banner lives in the book's own cover folder, so it can only belong to this book.
      if (data.banner_url !== existing?.banner_url) assertMediaPath(data.banner_url, "covers", data.id);
      const { action: _, ...book } = data;
      checked(await client.from("books").upsert(book));
      const oldBanner = existing?.banner_url;
      const prefix = "/api/public/media/covers/";
      if (oldBanner && oldBanner !== data.banner_url && oldBanner !== data.cover_url && oldBanner.startsWith(prefix)) await client.storage.from("covers").remove([oldBanner.slice(prefix.length)]);
      break;
    }
    case "bookStatus": checked(await client.from("books").update({ status: data.status, published_at: data.status === "published" ? new Date().toISOString() : null }).eq("id", data.id)); break;
    case "deleteBook": checked(await client.from("books").delete().eq("id", data.id)); break;
    case "saveChapter": {
      if (data.audio_path && (!data.audio_path.startsWith(`${data.book_id}/`) || !/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(data.audio_path.slice(data.book_id.length + 1)))) throw new Error("Arquivo de áudio inválido para este livro.");
      const { action: _, ...chapter } = data;
      checked(await client.from("chapters").upsert(chapter)); break;
    }
    case "deleteChapter": checked(await client.from("chapters").delete().eq("id", data.id)); break;
    case "saveReference": {
      if (data.table === "categories") checked(await client.from("categories").upsert({ id: data.id, name: data.name, slug: data.slug }));
      else if (data.table === "authors") checked(await client.from("authors").upsert({ id: data.id, name: data.name, bio: data.bio }));
      else checked(await client.from("narrators").upsert({ id: data.id, name: data.name }));
      break;
    }
    case "deleteReference": checked(await client.from(data.table).delete().eq("id", data.id)); break;
    case "setAdmin": {
      assertNotSelf(userId, data.id);
      if (data.enabled) checked(await client.from("user_roles").upsert({ user_id: data.id, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true }));
      else checked(await client.from("user_roles").delete().eq("user_id", data.id).eq("role", "admin"));
      break;
    }
    case "setBlocked": {
      assertNotSelf(userId, data.id);
      if (data.enabled) checked(await client.from("user_blocks").upsert({ user_id: data.id, blocked_by: userId }, { onConflict: "user_id", ignoreDuplicates: true }));
      else checked(await client.from("user_blocks").delete().eq("user_id", data.id));
      break;
    }
    case "saveSponsor": {
      assertSponsorImage(data.image_path, data.id);
      const previous = checked(await client.from("sponsor_banners").select("image_path").eq("id", data.id).maybeSingle());
      const { action: _, ...banner } = data;
      checked(await client.from("sponsor_banners").upsert({ ...banner, updated_at: new Date().toISOString() }));
      if (previous && previous.image_path !== data.image_path) await client.storage.from("sponsors").remove([previous.image_path]);
      break;
    }
    case "deleteSponsor": {
      const previous = checked(await client.from("sponsor_banners").select("image_path").eq("id", data.id).maybeSingle());
      checked(await client.from("sponsor_banners").delete().eq("id", data.id));
      if (previous) await client.storage.from("sponsors").remove([previous.image_path]);
      break;
    }
    case "saveHomeBanner": {
      const { action: _, ...input } = data;
      const banner = normalizeHomeBanner(input);
      // The image lives in the banner's own folder, so it can only belong to this banner.
      if (banner.image_path) assertSponsorImage(banner.image_path, banner.id);
      const previous = checked(await client.from("home_banners").select("image_path,position").eq("id", banner.id).maybeSingle());
      let position = previous?.position ?? 0;
      if (!previous) {
        const existing = checked(await client.from("home_banners").select("position").order("position", { ascending: false }).limit(HOME_BANNER_LIMIT)) ?? [];
        if (existing.length >= HOME_BANNER_LIMIT) throw new Error(`O limite é de ${HOME_BANNER_LIMIT} banners. Exclua um para criar outro.`);
        position = (existing[0]?.position ?? -1) + 1;
      }
      checked(await client.from("home_banners").upsert({ ...banner, position, updated_at: new Date().toISOString() }));
      if (previous?.image_path && previous.image_path !== banner.image_path) await client.storage.from("home-banners").remove([previous.image_path]);
      break;
    }
    case "deleteHomeBanner": {
      const previous = checked(await client.from("home_banners").select("image_path").eq("id", data.id).maybeSingle());
      checked(await client.from("home_banners").delete().eq("id", data.id));
      if (previous?.image_path) await client.storage.from("home-banners").remove([previous.image_path]);
      break;
    }
    case "setHomeBannerActive": checked(await client.from("home_banners").update({ active: data.active, updated_at: new Date().toISOString() }).eq("id", data.id)); break;
    case "reorderHomeBanners": {
      if (new Set(data.ids).size !== data.ids.length) throw new Error("Ordem inválida.");
      for (const [position, id] of data.ids.entries()) checked(await client.from("home_banners").update({ position }).eq("id", id));
      break;
    }
    case "moderateComment": checked(await client.from("chapter_comments").update({ hidden: data.hidden }).eq("id", data.id)); break;
    case "deleteComment": checked(await client.from("chapter_comments").delete().eq("id", data.id)); break;
    case "moderate": checked(await client.rpc("admin_set_review_hidden", { _review_id: data.id, _hidden: data.hidden })); break;
  }
  return { ok: true };
}
