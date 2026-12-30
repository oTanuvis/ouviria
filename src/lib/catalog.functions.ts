import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { catalogQuerySchema } from "./catalog-types";
import { fetchBook, fetchHome, searchBooks } from "./catalog.server";

export const getHome = createServerFn({ method: "GET" }).handler(async () => fetchHome());

export const searchCatalog = createServerFn({ method: "GET" })
  .inputValidator((d) => catalogQuerySchema.parse(d))
  .handler(async ({ data }) => searchBooks(data));

export const getBook = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ slug: z.string() }).parse(d))
  .handler(async ({ data }) => fetchBook(data.slug));
