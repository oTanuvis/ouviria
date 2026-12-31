import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { Moon, Sun } from "lucide-react";
import { Button } from "./ui/button";
import { Toaster } from "./ui/sonner";

type Theme = "dark" | "light";
const ThemeContext = createContext<{ theme: Theme; toggle: () => void }>({ theme: "dark", toggle: () => {} });
const storageKey = "ouviria-theme";

// Runs before painting; only the fixed, non-sensitive visual preference is read.
export const themeBootScript = `try{var t=localStorage.getItem('${storageKey}')==='light'?'light':'dark';document.documentElement.dataset.theme=t;document.documentElement.classList.toggle('dark',t==='dark')}catch(e){}`;

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>("dark");
  useEffect(() => {
    const apply = (value: Theme) => {
      document.documentElement.dataset["theme"] = value;
      document.documentElement.classList.toggle("dark", value === "dark");
      setTheme(value);
    };
    apply(document.documentElement.dataset["theme"] === "light" ? "light" : "dark");
    const sync = (event: StorageEvent) => { if (event.key === storageKey) apply(event.newValue === "light" ? "light" : "dark"); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset["theme"] = next;
    document.documentElement.classList.toggle("dark", next === "dark");
    setTheme(next);
    try { localStorage.setItem(storageKey, next); } catch { /* The theme still changes when storage is unavailable. */ }
  };
  return <ThemeContext.Provider value={{ theme, toggle }}>{children}<Toaster theme={theme} position="top-center" /></ThemeContext.Provider>;
}

export function ThemeToggle() {
  const { theme, toggle } = useContext(ThemeContext);
  return <Button variant="ghost" size="icon" onClick={toggle} aria-label={theme === "dark" ? "Ativar Soft Garden (tema claro)" : "Ativar Dark Forest (tema escuro)"} title={theme === "dark" ? "Soft Garden" : "Dark Forest"} className="shrink-0"><Sun className="theme-dark-logo size-4" /><Moon className="theme-light-logo size-4" /></Button>;
}