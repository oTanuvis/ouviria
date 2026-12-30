import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { verifyAdmin, performAdminAction } from "@/lib/admin.server";
import { assertNotSelf, assertMediaPath, adminActionSchema } from "@/lib/admin-schema";
const actor = "10000000-0000-4000-8000-000000000001";
const target = "20000000-0000-4000-8000-000000000001";
function client(allowed: boolean, error: object | null = null) {
  const rpc = vi.fn().mockResolvedValue({ data: allowed, error });
  const from = vi.fn();
  return { db: { rpc, from } as unknown as SupabaseClient<Database>, rpc, from };
}
describe("Administrative access", () => {
  it("refuses a regular user before any content write", async () => {
    const c = client(false);
    await expect(performAdminAction(c.db, actor, { action: "deleteBook", id: target })).rejects.toThrow("Acesso exclusivo");
    expect(c.from).not.toHaveBeenCalled();
    expect(c.rpc).toHaveBeenCalledWith("has_role", { _user_id: actor, _role: "admin" });
  });
  it("fails closed when role verification fails", async () => {
    const c = client(true, { message: "unavailable" });
    await expect(verifyAdmin(c.db, actor)).rejects.toThrow("Acesso exclusivo");
  });
  it("accepts a verified administrator", async () => {
    await expect(verifyAdmin(client(true).db, actor)).resolves.toBeUndefined();
  });
  it("prevents administrators removing their own access", async () => {
    const c = client(true);
    await expect(performAdminAction(c.db, actor, { action: "setAdmin", id: actor, enabled: false })).rejects.toThrow("próprio acesso");
    expect(c.from).not.toHaveBeenCalled();
  });
  it("prevents administrators blocking themselves", () => {
    expect(() => assertNotSelf(actor, actor)).toThrow();
    expect(() => assertNotSelf(actor, target)).not.toThrow();
  });
  it("uses insert-only conflict handling when granting a role", async () => {
    const c = client(true); const upsert = vi.fn().mockResolvedValue({ data: null, error: null });
    c.from.mockReturnValue({ upsert });
    await performAdminAction(c.db, actor, { action: "setAdmin", id: target, enabled: true });
    expect(upsert).toHaveBeenCalledWith({ user_id: target, role: "admin" }, { onConflict: "user_id,role", ignoreDuplicates: true });
  });
  it("uses insert-only conflict handling when blocking", async () => {
    const c = client(true); const upsert = vi.fn().mockResolvedValue({ data: null, error: null });
    c.from.mockReturnValue({ upsert });
    await performAdminAction(c.db, actor, { action: "setBlocked", id: target, enabled: true });
    expect(upsert).toHaveBeenCalledWith({ user_id: target, blocked_by: actor }, { onConflict: "user_id", ignoreDuplicates: true });
  });
  it("rejects fractional chapter duration before writing", () => {
    const action = { action: "saveChapter", id: target, book_id: target, title: "Chapter", position: 1, duration_seconds: 183.47, audio_path: null };
    expect(adminActionSchema.safeParse(action).success).toBe(false);
    expect(adminActionSchema.safeParse({ ...action, duration_seconds: 183 }).success).toBe(true);
  });
  it("accepts only media for the selected book", () => {
    expect(() => assertMediaPath(`/api/public/media/covers/${target}/cover.jpg`, "covers", target)).not.toThrow();
    expect(() => assertMediaPath(`/api/public/media/covers/${actor}/cover.jpg`, "covers", target)).toThrow();
    expect(() => assertMediaPath(`/api/public/media/covers/${target}/../cover.jpg`, "covers", target)).toThrow();
  });
});
