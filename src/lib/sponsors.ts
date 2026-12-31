import { z } from "zod";
import { databaseId } from "./identifiers";
export const SPONSOR_PLACEMENTS = [
  { id: "home", label: "Página inicial" },
  { id: "catalog", label: "Catálogo" },
  { id: "book", label: "Página do livro" },
  { id: "player", label: "Player aberto" },
] as const;
export const sponsorPlacementSchema = z.enum(["home", "catalog", "book", "player"]);
export type SponsorPlacement = z.infer<typeof sponsorPlacementSchema>;
export type Sponsor = { id: string; name: string; linkUrl: string; imageUrl: string; width: number; height: number; placement: SponsorPlacement };
/** Sponsors link out of the site, so only secure web addresses are accepted. */
export const sponsorLinkSchema = z.string().trim().max(500).refine(v => { try { const u = new URL(v); return u.protocol === "https:" && u.hostname.includes("."); } catch { return false; } }, "Informe um link completo começando com https://");
export const sponsorSchema = z.object({ id: databaseId, name: z.string().trim().min(1).max(120), link_url: sponsorLinkSchema, placement: sponsorPlacementSchema, active: z.boolean(), image_path: z.string().max(200), image_width: z.number().int().min(1).max(20000), image_height: z.number().int().min(1).max(20000) });
export function assertSponsorImage(path: string, id: string) {
  if (!path.startsWith(`${id}/`) || !/^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(path.slice(id.length + 1))) throw new Error("Imagem inválida para este banner.");
}
