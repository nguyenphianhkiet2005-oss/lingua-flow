"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { initialSettings, STORAGE_KEYS } from "../lib/demoData";
import usePersistentState from "../lib/usePersistentState";

type ResolvedTheme = "light" | "dark";
const ThemeContext = createContext<ResolvedTheme>("light");

export function useTheme(): ResolvedTheme {
  return useContext(ThemeContext);
}

export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [settings] = usePersistentState(STORAGE_KEYS.settings, initialSettings);
  const [theme, setTheme] = useState<ResolvedTheme>("light");

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const resolve = () => {
      const nextTheme: ResolvedTheme = settings.theme === "Dark" || (settings.theme === "System" && media.matches) ? "dark" : "light";
      setTheme(nextTheme);
      document.documentElement.dataset.theme = nextTheme;
    };
    resolve();
    media.addEventListener("change", resolve);
    return () => media.removeEventListener("change", resolve);
  }, [settings.theme]);

  return <ThemeContext.Provider value={theme}><div className="theme-root" data-theme={theme}>{children}</div></ThemeContext.Provider>;
}
