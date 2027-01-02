import { describe, expect, it } from "vitest";
import { homeBannerSchema, normalizeHomeBanner, splitHighlight, toHomeBanner, type HomeBannerInput, type HomeBannerRow } from "@/lib/home-banners";
import { publicMediaReference } from "@/lib/media-access";
import { adminActionSchema } from "@/lib/admin-schema";
import type { FeaturedBook } from "@/lib/catalog-types";
const id = "30000000-0000-0000-0000-000000000001";
const input: HomeBannerInput = { id, active: true, layout: "cover", eyebrow: "Novo", title: "Abra um novo mundo.", title_highlight: "mundo.", body: "", footnote: "", side_label: "", cover_label: "", button_label: "Explorar", button_kind: "catalog", button_url: null, book_id: null, show_sample: true, image_path: null, image_width: null, image_height: null };
const book = (slug: string): FeaturedBook => ({ id: slug, slug, title: slug, coverUrl: null, authorName: "", narratorName: "", categoryName: "", durationSeconds: 0, ratingAvg: 0, ratingCount: 0, synopsis: "", sampleUrl: null });
const row: HomeBannerRow = { ...input };
describe("home banner rules", () => {
  it("requires an image for the background-image style", () => {
    expect(() => normalizeHomeBanner({ ...input, layout: "image" })).toThrow("imagem de fundo");
    expect(normalizeHomeBanner({ ...input, layout: "image", image_path: `${id}/a.jpg`, image_width: 1920, image_height: 1080 }).image_path).toBe(`${id}/a.jpg`);
  });
  it("requires a link for an external button and drops it otherwise", () => {
    expect(() => normalizeHomeBanner({ ...input, button_kind: "link" })).toThrow("https://");
    expect(normalizeHomeBanner({ ...input, button_url: "https://parceiro.com.br" }).button_url).toBeNull();
  });
  it("accepts only secure external links", () => {
    expect(homeBannerSchema.safeParse({ ...input, button_kind: "link", button_url: "http://parceiro.com.br" }).success).toBe(false);
    expect(homeBannerSchema.safeParse({ ...input, button_kind: "link", button_url: "javascript:alert(1)" }).success).toBe(false);
    expect(homeBannerSchema.safeParse({ ...input, button_kind: "link", button_url: "https://parceiro.com.br/novels" }).success).toBe(true);
  });
  it("requires a title and a highlight that is part of it", () => {
    expect(homeBannerSchema.safeParse({ ...input, title: "  " }).success).toBe(false);
    expect(() => normalizeHomeBanner({ ...input, title_highlight: "outro" })).toThrow("trecho destacado");
  });
  it("needs a book when the button of an image banner opens the book", () => {
    const image = { layout: "image" as const, image_path: `${id}/a.jpg`, image_width: 10, image_height: 10, button_kind: "book" as const };
    expect(() => normalizeHomeBanner({ ...input, ...image })).toThrow("Escolha o livro");
    expect(normalizeHomeBanner({ ...input, ...image, book_id: id }).book_id).toBe(id);
  });
  it("is accepted as an admin action only with valid fields", () => {
    expect(adminActionSchema.safeParse({ action: "saveHomeBanner", ...input }).success).toBe(true);
    expect(adminActionSchema.safeParse({ action: "saveHomeBanner", ...input, layout: "video" }).success).toBe(false);
  });
});
describe("home banner shown to visitors", () => {
  it("uses the featured book when a cover banner has no published book of its own", () => {
    expect(toHomeBanner(row, null, book("destaque")).book?.slug).toBe("destaque");
    expect(toHomeBanner(row, book("proprio"), book("destaque")).book?.slug).toBe("proprio");
  });
  it("sends the button to the catalogue when its book is not available", () => {
    expect(toHomeBanner({ ...row, button_kind: "book" }, null, null).target).toEqual({ kind: "catalog" });
    expect(toHomeBanner({ ...row, button_kind: "book" }, book("proprio"), null).target).toEqual({ kind: "book", slug: "proprio" });
  });
  it("never links out to an insecure stored address", () => {
    expect(toHomeBanner({ ...row, button_kind: "link", button_url: "http://x.com" }, null, null).target).toEqual({ kind: "catalog" });
    expect(toHomeBanner({ ...row, button_kind: "link", button_url: "https://x.com" }, null, null).target).toEqual({ kind: "link", url: "https://x.com" });
  });
  it("falls back to the cover style when the image is missing", () => {
    expect(toHomeBanner({ ...row, layout: "image" }, null, null).layout).toBe("cover");
    const shown = toHomeBanner({ ...row, layout: "image", image_path: `${id}/a.jpg`, image_width: 1920, image_height: 1080 }, null, book("destaque"));
    expect(shown.image?.url).toBe(`/api/public/media/home-banners/${id}/a.jpg`);
    expect(shown.book).toBeNull();
  });
  it("highlights the chosen excerpt of the title", () => {
    expect(splitHighlight("Abra um novo mundo.", "mundo.")).toEqual({ before: "Abra um novo ", match: "mundo.", after: "" });
    expect(splitHighlight("Abra um novo mundo.", "lua")).toEqual({ before: "Abra um novo mundo.", match: "", after: "" });
  });
  it("lets banner images be checked against banners on air", () => {
    expect(publicMediaReference(`home-banners/${id}/a.jpg`)).toEqual({ bucket: "home-banners", path: `${id}/a.jpg`, reference: `/api/public/media/home-banners/${id}/a.jpg` });
  });
});
