import { z } from "zod";
import { databaseId } from "./identifiers";
import { sponsorLinkSchema } from "./sponsors";
import type { FeaturedBook } from "./catalog-types";

/** The home page shows at most this many banners, so the panel never needs pages. */
export const HOME_BANNER_LIMIT = 20;
export const HOME_BANNER_LAYOUTS = [
  { id: "cover", label: "Capa do livro em destaque" },
  { id: "image", label: "Imagem de fundo" },
] as const;
export const HOME_BANNER_BUTTONS = [
  { id: "catalog", label: "Catálogo" },
  { id: "book", label: "Página do livro do banner" },
  { id: "link", label: "Link externo" },
] as const;
export const homeBannerLayoutSchema = z.enum(["cover", "image"]);
export const homeBannerButtonSchema = z.enum(["catalog", "book", "link"]);
export type HomeBannerLayout = z.infer<typeof homeBannerLayoutSchema>;
export type HomeBannerButton = z.infer<typeof homeBannerButtonSchema>;

export const homeBannerSchema = z.object({
  id: databaseId,
  active: z.boolean(),
  layout: homeBannerLayoutSchema,
  eyebrow: z.string().trim().max(80),
  title: z.string().trim().min(1).max(160),
  title_highlight: z.string().trim().max(80),
  body: z.string().trim().max(400),
  footnote: z.string().trim().max(120),
  side_label: z.string().trim().max(60),
  cover_label: z.string().trim().max(40),
  button_label: z.string().trim().max(40),
  button_kind: homeBannerButtonSchema,
  button_url: sponsorLinkSchema.nullable(),
  book_id: databaseId.nullable(),
  show_sample: z.boolean(),
  image_path: z.string().max(200).nullable(),
  image_width: z.number().int().min(1).max(20000).nullable(),
  image_height: z.number().int().min(1).max(20000).nullable(),
});
export type HomeBannerInput = z.infer<typeof homeBannerSchema>;

/** Rules that span fields; the panel and the server both run them before saving. */
export function normalizeHomeBanner(input: HomeBannerInput): HomeBannerInput {
  const hasImage = !!input.image_path && !!input.image_width && !!input.image_height;
  if (input.layout === "image" && !hasImage) throw new Error("Envie a imagem de fundo do banner.");
  if (input.button_kind === "link" && !input.button_url) throw new Error("Informe o link do botão começando com https://");
  if (input.button_kind === "book" && input.layout === "image" && !input.book_id) throw new Error("Escolha o livro para onde o botão leva.");
  if (input.title_highlight && !input.title.includes(input.title_highlight)) throw new Error("O trecho destacado precisa aparecer no título.");
  return {
    ...input,
    button_url: input.button_kind === "link" ? input.button_url : null,
    image_path: hasImage ? input.image_path : null,
    image_width: hasImage ? input.image_width : null,
    image_height: hasImage ? input.image_height : null,
  };
}

export type HomeBannerTarget = { kind: "catalog" } | { kind: "book"; slug: string } | { kind: "link"; url: string };
export type HomeBanner = {
  id: string;
  layout: HomeBannerLayout;
  eyebrow: string;
  title: string;
  highlight: string;
  body: string;
  footnote: string;
  sideLabel: string;
  coverLabel: string;
  buttonLabel: string;
  target: HomeBannerTarget;
  book: FeaturedBook | null;
  showSample: boolean;
  image: { url: string; width: number; height: number } | null;
};

/** The texts the home page had before banners became editable; also the starting point of a new banner. */
export const DEFAULT_HOME_BANNER_TEXT = {
  eyebrow: "Uma história para se perder",
  title: "Feche os olhos.\nAbra um novo mundo.",
  title_highlight: "mundo.",
  body: "Deixe a rotina de lado e embarque em histórias que ficam com você, muito depois do último capítulo.",
  footnote: "A qualquer hora. Em qualquer lugar. No seu ritmo.",
  side_label: "Sua próxima aventura",
  cover_label: "Em destaque",
  button_label: "Explorar audiolivros",
} as const;

/** Shown while no banner is on air, so the top of the home page is never empty. */
export function defaultHomeBanner(book: FeaturedBook): HomeBanner {
  const t = DEFAULT_HOME_BANNER_TEXT;
  return { id: "default", layout: "cover", eyebrow: t.eyebrow, title: t.title, highlight: t.title_highlight, body: t.body, footnote: t.footnote, sideLabel: t.side_label, coverLabel: t.cover_label, buttonLabel: t.button_label, target: { kind: "catalog" }, book, showSample: true, image: null };
}

export type HomeBannerRow = Pick<HomeBannerInput, "id" | "eyebrow" | "title" | "title_highlight" | "body" | "footnote" | "side_label" | "cover_label" | "button_label" | "show_sample" | "book_id" | "button_url" | "image_path" | "image_width" | "image_height"> & { layout: string; button_kind: string };

/**
 * Turns a stored banner into what the home page shows. `linked` is the banner's own book only when it is
 * published; the cover style falls back to the catalogue's featured book, and a missing target falls back to the catalogue.
 */
export function toHomeBanner(row: HomeBannerRow, linked: FeaturedBook | null, featured: FeaturedBook | null): HomeBanner {
  const image = row.image_path && row.image_width && row.image_height ? { url: `/api/public/media/home-banners/${row.image_path}`, width: row.image_width, height: row.image_height } : null;
  const layout: HomeBannerLayout = row.layout === "image" && image ? "image" : "cover";
  const book = linked ?? (layout === "cover" ? featured : null);
  let target: HomeBannerTarget = { kind: "catalog" };
  if (row.button_kind === "link" && row.button_url && sponsorLinkSchema.safeParse(row.button_url).success) target = { kind: "link", url: row.button_url };
  else if (row.button_kind === "book" && book) target = { kind: "book", slug: book.slug };
  return { id: row.id, layout, eyebrow: row.eyebrow, title: row.title, highlight: row.title_highlight, body: row.body, footnote: row.footnote, sideLabel: row.side_label, coverLabel: row.cover_label, buttonLabel: row.button_label, target, book, showSample: row.show_sample, image: layout === "image" ? image : null };
}

/** Splits a title around its highlighted excerpt (last occurrence); no match means no highlight. */
export function splitHighlight(title: string, highlight: string): { before: string; match: string; after: string } {
  const at = highlight ? title.lastIndexOf(highlight) : -1;
  if (at < 0) return { before: title, match: "", after: "" };
  return { before: title.slice(0, at), match: highlight, after: title.slice(at + highlight.length) };
}
