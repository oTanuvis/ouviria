import { z } from "zod";
import type { BookSummary } from "./catalog-types";

/** Days a listener waits between two changes of their @username; the database enforces the same rule. */
export const USERNAME_CHANGE_DAYS = 30;
export const COMMENT_MAX_LENGTH = 2000;
export const COMMENTS_PAGE_SIZE = 30;

export const usernameSchema = z.string().regex(/^[a-z0-9_]{3,20}$/, "Use de 3 a 20 letras minúsculas, números ou _.");

/** What the person typed, as it would be stored: no @, no accents, lower case. */
export function normalizeUsername(text: string): string {
  return text.trim().replace(/^@+/, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** When the @username may change again; null when it can change now. */
export function nextUsernameChange(changedAt: string | null, now: Date = new Date()): Date | null {
  if (!changedAt) return null;
  const next = new Date(new Date(changedAt).getTime() + USERNAME_CHANGE_DAYS * 86_400_000);
  return next.getTime() > now.getTime() ? next : null;
}

const OWN_FILE = /^[A-Za-z0-9_-]+\.[A-Za-z0-9]+$/;
const PREFIX = "/api/public/media/avatars/";

/** Storage path of a photo or banner the person uploaded to their own folder; null for anything else. */
export function profileImagePath(reference: string | null | undefined, userId: string): string | null {
  if (!reference?.startsWith(`${PREFIX}${userId}/`)) return null;
  const file = reference.slice(PREFIX.length + userId.length + 1);
  return OWN_FILE.test(file) ? `${userId}/${file}` : null;
}

/** Address a page may show for a profile image: the person's own upload or the photo of their Google account. */
export function publicProfileImage(reference: string | null | undefined, userId: string): string | null {
  if (!reference) return null;
  if (profileImagePath(reference, userId)) return reference;
  return reference.startsWith("https://lh3.googleusercontent.com/") ? reference : null;
}

/** Plain words for the rules the database enforces on a profile. */
export function profileErrorMessage(error: { code?: string; message?: string }): string {
  const message = error.message ?? "";
  if (error.code === "23505") return "Esse nome de usuário já está em uso. Escolha outro.";
  if (message.includes("username_cooldown")) return `Você só pode trocar o nome de usuário a cada ${USERNAME_CHANGE_DAYS} dias.`;
  if (message.includes("username_reserved")) return "Esse nome de usuário não está disponível.";
  if (message.includes("username_invalid") || message.includes("profiles_username_format")) return "Use de 3 a 20 letras minúsculas, números ou _ no nome de usuário.";
  if (message.includes("display_name_invalid")) return "O nome de exibição precisa ter de 1 a 80 caracteres.";
  return "Não foi possível salvar o perfil";
}

export function commentErrorMessage(error: { message?: string }): string {
  return (error.message ?? "").includes("comment_rate_limit") ? "Você está comentando rápido demais. Espere um minuto e tente de novo." : "Não foi possível publicar o comentário";
}

/** "30 de dezembro de 2026", the same on the server and in every browser. */
export function formatJoined(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
}

export type PublicAuthor = { id: string; displayName: string; username: string | null; avatarUrl: string | null };
export type BadgeInfo = { id: string; name: string; description: string; icon: string; awardedAt: string };
export type PublicProfile = PublicAuthor & { bannerUrl: string | null; joinedAt: string; badges: BadgeInfo[]; showFavorites: boolean; favorites: BookSummary[] };
export type CommentInfo = { id: string; body: string; createdAt: string; author: PublicAuthor };
export type CommentsPage = { comments: CommentInfo[]; total: number | null; nextCursor: string | null };
export type CommentTarget = { chapterId: string; bookId: string; bookTitle: string; chapterTitle: string; position: number };
