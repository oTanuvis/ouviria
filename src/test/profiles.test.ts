import { describe, expect, it } from "vitest";
import { USERNAME_CHANGE_DAYS, nextUsernameChange, normalizeUsername, profileErrorMessage, profileImagePath, publicProfileImage, usernameSchema } from "@/lib/profiles";

const user = "11111111-2222-3333-4444-555555555555";

describe("nome de usuário", () => {
  it("aceita só letras minúsculas, números e _ entre 3 e 20 caracteres", () => {
    for (const ok of ["ana", "leitor_42", "a".repeat(20)]) expect(usernameSchema.safeParse(ok).success).toBe(true);
    for (const bad of ["ab", "a".repeat(21), "Ana", "ana maria", "ana-maria", "joão", "@ana"]) expect(usernameSchema.safeParse(bad).success).toBe(false);
  });
  it("normaliza o que a pessoa digita", () => {
    expect(normalizeUsername(" @João_Silva ")).toBe("joao_silva");
  });
  it("só libera nova troca 30 dias depois da última", () => {
    expect(USERNAME_CHANGE_DAYS).toBe(30);
    const changed = "2026-12-01T12:00:00.000Z";
    expect(nextUsernameChange(null)).toBeNull();
    expect(nextUsernameChange(changed, new Date("2026-12-30T12:00:00.000Z"))?.toISOString()).toBe("2026-12-31T12:00:00.000Z");
    expect(nextUsernameChange(changed, new Date("2026-12-31T12:00:00.000Z"))).toBeNull();
  });
  it("explica nome repetido e troca antes do prazo", () => {
    expect(profileErrorMessage({ code: "23505" })).toContain("já está em uso");
    expect(profileErrorMessage({ message: "username_cooldown" })).toContain("30 dias");
  });
});

describe("imagens do perfil", () => {
  it("aceita só arquivos da pasta da própria pessoa", () => {
    expect(profileImagePath(`/api/public/media/avatars/${user}/foto.jpg`, user)).toBe(`${user}/foto.jpg`);
    expect(profileImagePath(`/api/public/media/avatars/outra/foto.jpg`, user)).toBeNull();
    expect(profileImagePath(`/api/public/media/avatars/${user}/../x.jpg`, user)).toBeNull();
    expect(profileImagePath(`/api/public/media/covers/${user}/foto.jpg`, user)).toBeNull();
  });
  it("não mostra endereços externos desconhecidos", () => {
    expect(publicProfileImage("https://example.com/rastreador.png", user)).toBeNull();
    expect(publicProfileImage("https://lh3.googleusercontent.com/a/abc", user)).toBe("https://lh3.googleusercontent.com/a/abc");
    expect(publicProfileImage(null, user)).toBeNull();
  });
});
