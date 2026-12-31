import { createServerFn } from "@tanstack/react-start";
import { sponsorPlacementSchema, type Sponsor } from "./sponsors";
export const getSponsors = createServerFn({ method: "GET" }).handler(async (): Promise<Sponsor[]> => {
  const { supabasePublic } = await import("@/integrations/supabase/client.server");
  const result = await supabasePublic.from("sponsor_banners").select("id,name,link_url,image_path,image_width,image_height,placement").eq("active", true).order("created_at").order("id").limit(40);
  if (result.error) { console.error("[sponsors] could not load banners"); return []; }
  return result.data.flatMap(b => { const placement = sponsorPlacementSchema.safeParse(b.placement).data; return placement ? [{ id: b.id, name: b.name, linkUrl: b.link_url, imageUrl: `/api/public/media/sponsors/${b.image_path}`, width: b.image_width, height: b.image_height, placement }] : []; });
});
