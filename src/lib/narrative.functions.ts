import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { databaseId } from "./identifiers";
import { verifyAdmin, checked } from "./admin.server";
import { narrativeActionSchema, validateInterval } from "./narrative";
import { readNarrative, browserStorageUrl } from "./narrative.server";
export const getBookNarrative = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(d => z.object({ bookId: databaseId }).parse(d)).handler(async ({ data,context }) => {
  await verifyAdmin(context.supabase,context.userId); return readNarrative(context.supabase,data.bookId);
});
export const getChapterEditor = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator(d => z.object({ chapterId: databaseId }).parse(d)).handler(async ({data,context}) => {
  const db = context.supabase; await verifyAdmin(db,context.userId);
  const chapter = checked(await db.from("chapters").select("*").eq("id",data.chapterId).single());
  if (!chapter) throw new Error("Capítulo não encontrado.");
  if (!chapter.audio_path) throw new Error("Envie o áudio do capítulo antes de abrir o editor.");
  const signed = checked(await db.storage.from("audio").createSignedUrl(chapter.audio_path,3600));
  if (!signed) throw new Error("Não foi possível abrir o áudio.");
  return { chapter, url: browserStorageUrl(signed.signedUrl), narrative: await readNarrative(db,chapter.book_id,chapter.id) };
});
export const saveNarrative = createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator(d => narrativeActionSchema.parse(d)).handler(async ({data,context}) => {
  const db = context.supabase; await verifyAdmin(db,context.userId);
  if (data.action === "delete") { checked(await db.from(data.table).delete().eq("id",data.id)); return {ok:true}; }
  if (data.action === "event") {
    const chapter = checked(await db.from("chapters").select("book_id,duration_seconds").eq("id",data.chapterId).single());
    if (!chapter) throw new Error("Capítulo não encontrado.");
    validateInterval(data.start,data.end,chapter.duration_seconds);
    const reference = checked(await db.from(data.kind === "character" ? "book_characters" : "book_environments").select("book_id").eq("id",data.referenceId).single());
    if (!reference || reference.book_id !== chapter.book_id) throw new Error("Selecione um cadastro deste livro.");
    checked(await db.from("chapter_events").upsert({id:data.id,chapter_id:data.chapterId,start_seconds:data.start,end_seconds:data.end,kind:data.kind,character_id:data.kind === "character" ? data.referenceId : null,environment_id:data.kind === "environment" ? data.referenceId : null}));
  } else if (data.action === "character") {
    if (data.image_path && (!data.image_path.startsWith(`${data.bookId}/`) || !/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(data.image_path.slice(data.bookId.length+1)))) throw new Error("Imagem inválida para este livro.");
    checked(await db.from("book_characters").upsert({id:data.id,book_id:data.bookId,name:data.name,image_path:data.image_path}));
  } else checked(await db.from("book_environments").upsert({id:data.id,book_id:data.bookId,name:data.name,effect:data.effect,color:data.color,intensity:data.intensity}));
  return {ok:true};
});
