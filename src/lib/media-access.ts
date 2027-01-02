/** Only deliberately public media (catalog covers, samples, sponsor and home banners, and profile images) can pass the public endpoint. */
export function publicMediaReference(splat: string): { bucket: "covers" | "samples" | "sponsors" | "avatars" | "home-banners"; path: string; reference: string } | null {
  const parts = splat.split("/");
  const bucket = parts[0];
  const path = parts.slice(1).join("/");
  if ((bucket !== "covers" && bucket !== "samples" && bucket !== "sponsors" && bucket !== "avatars" && bucket !== "home-banners") || !path || parts.some(p => !p || p === "." || p === "..") || /[\\?#%]/.test(path)) return null;
  return { bucket, path, reference: `/api/public/media/${bucket}/${path}` };
}

/** Book columns that may publish a file of that folder: a cover file can be the cover or the page banner. */
export function publicBookColumns(bucket: "covers" | "samples"): readonly ("cover_url" | "banner_url" | "sample_url")[] {
  return bucket === "covers" ? ["cover_url", "banner_url"] : ["sample_url"];
}

/** Stored photo references are not signed URLs; only the owner signs their file. */
export function ownedAvatarPath(reference: string | null, userId: string): string | null {
  if (!reference?.startsWith("/api/public/media/avatars/")) return null;
  const path = reference.slice("/api/public/media/avatars/".length);
  const parts = path.split("/");
  if (parts[0] !== userId || parts.length < 2 || parts.some(p => !p || p === "." || p === "..") || /[\\?#%]/.test(path)) return null;
  return path;
}

/** Owner of a profile image path (`<user id>/<file>`); null for any other shape, so nested or foreign paths never match. */
export function profileImageOwner(path: string): string | null {
  const parts = path.split("/");
  const owner = parts[0] ?? "";
  if (parts.length !== 2 || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(owner) || !/^[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/.test(parts[1] ?? "")) return null;
  return owner;
}
