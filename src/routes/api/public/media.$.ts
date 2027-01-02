import { createFileRoute } from "@tanstack/react-router";

import { profileImageOwner, publicBookColumns, publicMediaReference } from "@/lib/media-access";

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
        let allowed = false;
        if (media.bucket === "sponsors") {
          const linked = await supabasePublic.from("sponsor_banners").select("id").eq("active", true).eq("image_path", media.path).limit(1).maybeSingle();
          allowed = !linked.error && !!linked.data;
        } else if (media.bucket === "home-banners") {
          // A home banner image is public only while a banner on air uses that exact file.
          const linked = await supabasePublic.from("home_banners").select("id").eq("active", true).eq("image_path", media.path).limit(1).maybeSingle();
          allowed = !linked.error && !!linked.data;
        } else if (media.bucket === "avatars") {
          // A profile image is public only while its owner's profile shows that exact file
          // as photo or banner; every other file in the folder stays private.
          const owner = profileImageOwner(media.path);
          if (owner) {
            const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
            const profile = await supabaseAdmin.from("profiles").select("avatar_url, banner_url").eq("id", owner).maybeSingle();
            allowed = !profile.error && !!profile.data && (profile.data.avatar_url === media.reference || profile.data.banner_url === media.reference);
          }
        } else {
          // A cover file may be a book's cover or its page banner; each is matched exactly.
          for (const column of publicBookColumns(media.bucket)) {
            const linked = await supabasePublic.from("books").select("id").eq("status", "published").eq(column, media.reference).limit(1).maybeSingle();
            if (linked.error) break;
            if (linked.data) { allowed = true; break; }
          }
        }
        if (!allowed) return new Response("Not found", { status: 404 });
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
