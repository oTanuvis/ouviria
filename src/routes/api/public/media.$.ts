import { createFileRoute } from "@tanstack/react-router";

import { publicMediaReference } from "@/lib/media-access";

export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const media = publicMediaReference(params._splat ?? "");
        if (!media) return new Response("Not found", { status: 404 });
        const { supabasePublic } = await import("@/integrations/supabase/client.server");
        // Verify a published book references this exact file before privileged signing.
        // Never authorize by bucket alone: drafts, unlinked files and avatars stay private.
        // Sponsor images are public only while an active banner uses that exact file.
        const linked = media.bucket === "sponsors"
          ? await supabasePublic.from("sponsor_banners").select("id").eq("active", true).eq("image_path", media.path).limit(1).maybeSingle()
          : await supabasePublic.from("books").select("id").eq("status", "published").eq(media.bucket === "covers" ? "cover_url" : "sample_url", media.reference).limit(1).maybeSingle();
        if (linked.error || !linked.data) return new Response("Not found", { status: 404 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from(media.bucket).createSignedUrl(media.path, 300);
        if (error || !data?.signedUrl) return new Response("Not found", { status: 404 });

        const target = new URL(data.signedUrl);
        const browserBase = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
        if (browserBase) {
          const base = new URL(browserBase);
          target.protocol = base.protocol;
          target.host = base.host;
        }
        return new Response(null, {
          status: 302,
          headers: { Location: target.toString(), "Cache-Control": "no-store" },
        });
      },
    },
  },
});
