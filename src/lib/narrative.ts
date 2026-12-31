import { z } from "zod";
import { databaseId } from "./identifiers";
import type { Tables } from "@/integrations/supabase/types";
export const EFFECTS = [{ value: "rain", label: "Chuva" }, { value: "snow", label: "Neve" }, { value: "fog", label: "Névoa / floresta" }, { value: "embers", label: "Brasas / fogo" }, { value: "stars", label: "Estrelas / noite" }] as const;
export const effectSchema = z.enum(["rain", "snow", "fog", "embers", "stars"]);
export type Character = Tables<"book_characters"> & { imageUrl: string | null };
export type Environment = Tables<"book_environments">;
export type NarrativeEvent = Tables<"chapter_events">;
export type NarrativeData = { characters: Character[]; environments: Environment[]; events: NarrativeEvent[] };
export const EMPTY_NARRATIVE: NarrativeData = { characters: [], environments: [], events: [] };
export function activeNarrative(data: NarrativeData, time: number) {
  // Half-open intervals: exact end belongs to the next scene. Latest start wins if old data overlaps.
  const active = data.events.filter(e => time >= e.start_seconds && time < e.end_seconds).sort((a,b) => b.start_seconds - a.start_seconds || a.id.localeCompare(b.id));
  const characterId = active.find(e => e.kind === "character")?.character_id;
  const environmentId = active.find(e => e.kind === "environment")?.environment_id;
  return { character: data.characters.find(c => c.id === characterId) ?? null, environment: data.environments.find(e => e.id === environmentId) ?? null };
}
export function validateInterval(start: number, end: number, duration: number) {
  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || end <= start || end > duration) throw new Error("O trecho deve começar em zero ou depois e terminar após o início, dentro do capítulo.");
}
export function parseTime(value: string) {
  const parts = value.trim().split(":"); if (parts.length > 3 || !parts.every(p => /^\d+(?:\.\d+)?$/.test(p))) return NaN;
  return parts.reduce((seconds,p) => seconds * 60 + Number(p), 0);
}
export function timeInput(seconds: number) { const minutes = Math.floor(seconds / 60); return `${minutes}:${(seconds % 60).toFixed(2).padStart(5,"0")}`; }
export const narrativeActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("character"), id: databaseId, bookId: databaseId, name: z.string().trim().min(1).max(100), image_path: z.string().nullable() }),
  z.object({ action: z.literal("environment"), id: databaseId, bookId: databaseId, name: z.string().trim().min(1).max(100), effect: effectSchema, color: z.string().regex(/^#[0-9a-f]{6}$/i), intensity: z.number().min(0.1).max(1) }),
  z.object({ action: z.literal("event"), id: databaseId, chapterId: databaseId, start: z.number().min(0), end: z.number().positive(), kind: z.enum(["character","environment"]), referenceId: databaseId }),
  z.object({ action: z.literal("delete"), id: databaseId, table: z.enum(["book_characters","book_environments","chapter_events"]) }),
]);

/** A character image may only be signed when it sits directly in its own book's folder. */
export function characterImagePath(path: string | null, bookId: string): string | null {
  if (!path || !path.startsWith(`${bookId}/`)) return null;
  return /^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$/.test(path.slice(bookId.length + 1)) ? path : null;
}
