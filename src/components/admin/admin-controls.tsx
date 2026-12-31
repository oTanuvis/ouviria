import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { adminAction } from "@/lib/admin.functions";
import type { AdminAction } from "@/lib/admin-schema";
import { supabase } from "@/integrations/supabase/client";
export function useAdminAction(onSuccess?: () => void) {
  const queryClient = useQueryClient(); const action = useServerFn(adminAction);
  return useMutation({ mutationFn: (data: AdminAction) => action({ data }), onSuccess: async () => {
    await Promise.all(["admin", "home", "catalog", "book", "me", "sponsors"].map(key => queryClient.invalidateQueries({ queryKey: [key] })));
    toast.success("Alteração salva."); onSuccess?.();
  }, onError: error => toast.error(error instanceof Error ? error.message : "Não foi possível salvar.") });
}
export function slugify(value: string) { return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""); }
export async function uploadMedia(file: File, bucket: "covers" | "samples" | "audio", bookId: string) {
  const limit = bucket === "covers" ? 10 * 1024 * 1024 : 50 * 1024 * 1024;
  if (!file.type.startsWith(bucket === "covers" ? "image/" : "audio/")) throw new Error("Selecione um arquivo do tipo indicado.");
  if (file.size > limit) throw new Error(`O arquivo deve ter até ${bucket === "covers" ? 10 : 50} MB.`);
  const extension = file.name.split(".").pop()?.replace(/[^a-zA-Z0-9]/g, "") || (bucket === "covers" ? "jpg" : "mp3");
  const path = `${bookId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("Não foi possível enviar o arquivo. Confira o tamanho e tente novamente.");
  return { bucket, path, reference: bucket === "audio" ? path : `/api/public/media/${bucket}/${path}` };
}
export async function audioDuration(file: File) {
  const url = URL.createObjectURL(file);
  try { return await new Promise<number>((resolve, reject) => { const audio = new Audio(); audio.preload = "metadata"; audio.onloadedmetadata = () => { const duration = audio.duration; audio.src = ""; Number.isFinite(duration) ? resolve(Math.round(duration)) : reject(new Error("Não foi possível ler a duração do áudio.")); }; audio.onerror = () => reject(new Error("O arquivo de áudio não pôde ser lido.")); audio.src = url; }); }
  finally { URL.revokeObjectURL(url); }
}
