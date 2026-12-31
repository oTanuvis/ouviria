/** Only deliberately public media (catalog covers, samples and sponsor banners) can pass the public endpoint. */
export function publicMediaReference(splat: string): { bucket: "covers" | "samples" | "sponsors"; path: string; reference: string } | null {
  const parts = splat.split("/");
  const bucket = parts[0];
  const path = parts.slice(1).join("/");
  if ((bucket !== "covers" && bucket !== "samples" && bucket !== "sponsors") || !path || parts.some(p => !p || p === "." || p === "..") || /[\\?#%]/.test(path)) return null;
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
