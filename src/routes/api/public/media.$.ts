import { createFileRoute } from "@tanstack/react-router";

// Public media only: covers, samples and avatars. Full audiobook audio lives in a
// separate private folder and is never served here.
const PUBLIC_BUCKETS = new Set(["covers", "samples", "avatars"]);

export const Route = createFileRoute("/api/public/media/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const parts = (params._splat ?? "").split("/").filter(Boolean);
        const bucket = parts[0];
        const path = parts.slice(1).join("/");
        if (!bucket || !PUBLIC_BUCKETS.has(bucket) || !path || path.includes("..")) {
          return new Response("Not found", { status: 404 });
        }
        const { supabasePublic } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabasePublic.storage.from(bucket).createSignedUrl(path, 3600);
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
          headers: { Location: target.toString(), "Cache-Control": "public, max-age=1800" },
        });
      },
    },
  },
});
