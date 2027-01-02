import { databaseId } from "./identifiers";
import { z } from "zod";
import { sponsorSchema } from "./sponsors";
import { HOME_BANNER_LIMIT, homeBannerSchema } from "./home-banners";
export const adminSectionSchema = z.enum(["overview", "books", "categories", "authors", "narrators", "users", "reviews", "comments", "sponsors", "banners"]);
export type AdminSection = z.infer<typeof adminSectionSchema>;
export const adminListSchema = z.object({ section: adminSectionSchema, page: z.number().int().min(1).default(1), q: z.string().max(100).default("") });
const id = databaseId;
export const adminActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("saveBook"), id, title: z.string().trim().min(1).max(200), slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), synopsis: z.string().max(20000), author_id: id.nullable(), narrator_id: id.nullable(), category_id: id.nullable(), featured: z.boolean(), cover_url: z.string().nullable(), sample_url: z.string().nullable(), banner_url: z.string().nullable() }),
  z.object({ action: z.literal("bookStatus"), id, status: z.enum(["draft", "published"]) }),
  z.object({ action: z.literal("deleteBook"), id }),
  z.object({ action: z.literal("saveChapter"), id, book_id: id, title: z.string().trim().min(1).max(200), position: z.number().int().min(1), duration_seconds: z.number().int().min(0), audio_path: z.string().nullable() }),
  z.object({ action: z.literal("deleteChapter"), id }),
  z.object({ action: z.literal("saveReference"), table: z.enum(["categories", "authors", "narrators"]), id, name: z.string().trim().min(1).max(200), slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/), bio: z.string().max(10000) }),
  z.object({ action: z.literal("deleteReference"), table: z.enum(["categories", "authors", "narrators"]), id }),
  z.object({ action: z.literal("setAdmin"), id, enabled: z.boolean() }),
  z.object({ action: z.literal("setBlocked"), id, enabled: z.boolean() }),
  sponsorSchema.extend({ action: z.literal("saveSponsor") }),
  z.object({ action: z.literal("deleteSponsor"), id }),
  homeBannerSchema.extend({ action: z.literal("saveHomeBanner") }),
  z.object({ action: z.literal("deleteHomeBanner"), id }),
  z.object({ action: z.literal("setHomeBannerActive"), id, active: z.boolean() }),
  z.object({ action: z.literal("reorderHomeBanners"), ids: z.array(id).min(1).max(HOME_BANNER_LIMIT) }),
  z.object({ action: z.literal("moderate"), id, hidden: z.boolean() }),
  z.object({ action: z.literal("moderateComment"), id, hidden: z.boolean() }),
  z.object({ action: z.literal("deleteComment"), id }),
]);
export type AdminAction = z.infer<typeof adminActionSchema>;
export function assertNotSelf(actor: string, target: string) {
  if (actor === target) throw new Error("Você não pode bloquear sua própria conta ou remover seu próprio acesso administrativo.");
}
export function assertMediaPath(reference: string | null, bucket: "covers" | "samples", bookId: string) {
  if (reference === null) return;
  const prefix = `/api/public/media/${bucket}/${bookId}/`;
  if (!reference.startsWith(prefix) || !/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(reference.slice(prefix.length))) throw new Error("Arquivo inválido para este livro.");
}
