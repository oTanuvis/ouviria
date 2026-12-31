/** Where a chapter should start when the listener opens it again. */
export type SavedChapter = { position: number; completed: boolean };
export const RESUME_MIN_SECONDS = 5;
export function resumePosition(saved: SavedChapter | null | undefined, durationSeconds: number): number {
  if (!saved || saved.completed || saved.position < RESUME_MIN_SECONDS) return 0;
  if (durationSeconds > 3 && saved.position >= durationSeconds - 3) return 0;
  return saved.position;
}

/** Where this listener is in a book as a whole (the chapter and second last heard). */
export type SavedBook = { chapterId: string | null; position: number; completed: boolean };
/** Main button on the book page: start, continue from the saved point, or listen again once finished. */
export function listenIntent(saved: SavedBook | null | undefined, firstChapterId: string | undefined): "start" | "continue" | "again" {
  if (!saved) return "start";
  if (saved.completed) return "again";
  const beyondFirst = !!saved.chapterId && saved.chapterId !== firstChapterId;
  return beyondFirst || saved.position >= RESUME_MIN_SECONDS ? "continue" : "start";
}
