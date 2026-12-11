"use client";

import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  function toggleTheme() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = theme;
    try {
      localStorage.setItem("hub-color-mode", theme);
    } catch {}
  }

  return (
    <button type="button" className="icon-button theme-button" aria-label="Alternar tema" title="Alternar tema" onClick={toggleTheme}>
      <Moon className="moon-icon" size={18} />
      <Sun className="sun-icon" size={18} />
    </button>
  );
}
