import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { checked } from "./admin.server";
import { type NarrativeData } from "./narrative";
export function browserStorageUrl(value: string) {
  const url = new URL(value); const base = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  if (base) { const b = new URL(base); url.host = b.host; url.protocol = b.protocol; } return url.toString();
}
export async function readNarrative(db: SupabaseClient<Database>, bookId: string, chapterId?: string): Promise<NarrativeData> {
  const characters = checked(await db.from("book_characters").select("*").eq("book_id",bookId).order("created_at").order("id").limit(200)) ?? [];
  const environments = checked(await db.from("book_environments").select("*").eq("book_id",bookId).order("created_at").order("id").limit(200)) ?? [];
  const events = chapterId ? checked(await db.from("chapter_events").select("*").eq("chapter_id",chapterId).order("start_seconds").order("id").limit(1000)) ?? [] : [];
  const paths = characters.flatMap(c => c.image_path ? [c.image_path] : []);
  const signed = paths.length ? checked(await db.storage.from("characters").createSignedUrls(paths,3600)) ?? [] : [];
  return { characters: characters.map(c => { const url = signed.find(s => s.path === c.image_path)?.signedUrl; return { ...c, imageUrl: url ? browserStorageUrl(url) : null }; }), environments, events };
}
