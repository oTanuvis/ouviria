import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider, ThemeToggle, themeBootScript } from "@/components/theme-provider";

describe("Ouviria theme preference", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset["theme"] = "dark";
    document.documentElement.classList.add("dark");
  });
  afterEach(cleanup);

  it("opens in Dark Forest when no preference is saved", () => {
    new Function(themeBootScript)();
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);
  });

  it("restores Soft Garden before painting a returning visit", () => {
    localStorage.setItem("ouviria-theme", "light");
    new Function(themeBootScript)();
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect(document.documentElement.classList.contains("dark")).toBe(false);
  });

  it("switches instantly and saves both theme choices", () => {
    render(<ThemeProvider><ThemeToggle /></ThemeProvider>);
    fireEvent.click(screen.getByRole("button", { name: "Ativar Soft Garden (tema claro)" }));
    expect(document.documentElement.dataset["theme"]).toBe("light");
    expect(localStorage.getItem("ouviria-theme")).toBe("light");
    fireEvent.click(screen.getByRole("button", { name: "Ativar Dark Forest (tema escuro)" }));
    expect(document.documentElement.dataset["theme"]).toBe("dark");
    expect(localStorage.getItem("ouviria-theme")).toBe("dark");
  });
});