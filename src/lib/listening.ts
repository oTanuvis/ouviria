/** Where a chapter should start when the listener opens it again. */
export type SavedChapter = { position: number; completed: boolean };
export const RESUME_MIN_SECONDS = 5;
export function resumePosition(saved: SavedChapter | null | undefined, durationSeconds: number): number {
  if (!saved || saved.completed || saved.position < RESUME_MIN_SECONDS) return 0;
  if (durationSeconds > 3 && saved.position >= durationSeconds - 3) return 0;
  return saved.position;
}
