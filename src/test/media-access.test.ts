import { describe, expect, it } from "vitest";
import { ownedAvatarPath, publicMediaReference } from "@/lib/media-access";
describe("public media boundary", () => {
  it("allows covers to be checked against a published book reference", () => {
    expect(publicMediaReference("covers/book.jpg")).toEqual({bucket:"covers",path:"book.jpg",reference:"/api/public/media/covers/book.jpg"});
  });
  it("allows samples to be checked against a published book reference", () => {
    expect(publicMediaReference("samples/book.mp3")?.bucket).toBe("samples");
  });
  it("never admits profile photos through the public endpoint", () => {
    expect(publicMediaReference("avatars/user/photo.jpg")).toBeNull();
  });
  it("never admits full audio through the public endpoint", () => {
    expect(publicMediaReference("audio/book/chapter.mp3")).toBeNull();
  });
  it("rejects paths that could differ after URL normalization", () => {
    for (const p of ["covers/../photo.jpg","covers/%2e%2e/photo.jpg","covers//photo.jpg","covers/a?b.jpg"]) expect(publicMediaReference(p)).toBeNull();
  });
});
describe("private avatar references", () => {
  it("resolves the owner's uploaded photo", () => {
    expect(ownedAvatarPath("/api/public/media/avatars/user-1/photo.jpg", "user-1")).toBe("user-1/photo.jpg");
  });
  it("rejects other owners' files", () => {
    expect(ownedAvatarPath("/api/public/media/avatars/user-2/photo.jpg", "user-1")).toBeNull();
  });
  it("does not turn external identity photos into storage paths", () => {
    expect(ownedAvatarPath("https://example.com/photo.jpg", "user-1")).toBeNull();
  });
});
