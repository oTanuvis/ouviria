import { readNarrative } from "./narrative.server";
import { databaseId } from "./identifiers";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
export const getChapterAudio = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ chapterId: databaseId }).parse(d))
  .handler(async ({ data, context }) => {
    const blocked = await context.supabase.rpc("is_blocked");
    if (blocked.error || blocked.data) throw new Error("Sua conta está bloqueada para ouvir audiolivros.");
    const { data: chapter, error } = await context.supabase.from("chapters").select("audio_path,book_id").eq("id", data.chapterId).maybeSingle();
    if (error || !chapter?.audio_path) throw new Error("Este capítulo ainda não tem áudio.");
    const result = await context.supabase.storage.from("audio").createSignedUrl(chapter.audio_path, 3600);
    if (result.error || !result.data) throw new Error("Não foi possível abrir o áudio.");
    const url = new URL(result.data.signedUrl);
    const browserBase = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
    if (browserBase) { const base = new URL(browserBase); url.protocol = base.protocol; url.host = base.host; }
    return { url: url.toString(), narrative: await readNarrative(context.supabase, chapter.book_id, data.chapterId) };
  });
