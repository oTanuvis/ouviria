import { z } from "zod";
// PostgreSQL accepts UUIDs independently of RFC version/variant bits, including seeded IDs.
export const databaseId = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Identificador inválido.");
