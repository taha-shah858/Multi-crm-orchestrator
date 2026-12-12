"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export interface ThemeColors {
  crmBase: string;
  crmSurface: string;
  crmCard: string;
  crmInner: string;
  primaryCyan: string;
  secondaryPink: string;
  tertiaryPurple: string;
  crmText: string;
  crmTextMuted: string;
}

export interface ThemeDefinition {
  name: string;
  label: string;
  colors: ThemeColors;
}

const SWISS_LIGHT_COLORS: ThemeColors = {
  crmBase: "#FFFFFF",
  crmSurface: "#FFFFFF",
  crmCard: "#FFFFFF",
  crmInner: "#F7F8F9",
  primaryCyan: "#4F46E5",
  secondaryPink: "#4338CA",
  tertiaryPurple: "#4F46E5",
  crmText: "#0D0E11",
  crmTextMuted: "#606673",
};

const LINEAR_DARK_COLORS: ThemeColors = {
  crmBase: "#111317",
  crmSurface: "#111317",
  crmCard: "#16191F",
  crmInner: "#0B0C0E",
  primaryCyan: "#6366F1",
  secondaryPink: "#818CF8",
  tertiaryPurple: "#6366F1",
  crmText: "#F3F4F6",
  crmTextMuted: "#9CA3AF",
};

export const THEME_PRESETS: Record<string, ThemeDefinition> = {
  lumina: {
    name: "lumina",
    label: "Swiss Light (Default)",
    colors: SWISS_LIGHT_COLORS,
  },
  light: {
    name: "light",
    label: "Swiss Light",
    colors: SWISS_LIGHT_COLORS,
  },
  dark: {
    name: "dark",
    label: "Linear Obsidian Dark",
    colors: LINEAR_DARK_COLORS,
  },
};

interface ThemeContextType {
  currentTheme: string;
  isDark: boolean;
  setTheme: (themeName: string) => void;
  toggleTheme: () => void;
  colors: ThemeColors;
  updateColor: (key: keyof ThemeColors, value: string) => void;
  presets: typeof THEME_PRESETS;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function readStoredTheme(): string {
  if (typeof window === "undefined") return "light";
  try {
    const stored = window.localStorage.getItem("multi_crm_theme");
    if (stored === "dark") return "dark";
    return "light";
  } catch {
    return "light";
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [currentTheme, setCurrentTheme] = useState<string>("light");
  const [colors, setColors] = useState<ThemeColors>(SWISS_LIGHT_COLORS);

  useEffect(() => {
    const initial = readStoredTheme();
    if (initial === "dark") {
      // Sync with persisted dark preference on client hydration.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentTheme("dark");
      setColors(LINEAR_DARK_COLORS);
    }
  }, []);

  const isDark = currentTheme === "dark";

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--crm-base", colors.crmBase);
    root.style.setProperty("--crm-surface", colors.crmSurface);
    root.style.setProperty("--crm-card", colors.crmCard);
    root.style.setProperty("--crm-inner", colors.crmInner);
    root.style.setProperty("--primary-cyan", colors.primaryCyan);
    root.style.setProperty("--secondary-pink", colors.secondaryPink);
    root.style.setProperty("--tertiary-purple", colors.tertiaryPurple);
    root.style.setProperty("--crm-text", colors.crmText);
    root.style.setProperty("--crm-text-muted", colors.crmTextMuted);
    root.style.colorScheme = isDark ? "dark" : "light";
    root.setAttribute("data-theme", isDark ? "dark" : "light");
    root.classList.toggle("dark", isDark);
  }, [colors, isDark]);

  const setTheme = useCallback((themeName: string) => {
    const normalized = themeName === "dark" ? "dark" : "light";
    const preset = THEME_PRESETS[normalized] ?? THEME_PRESETS.light;
    setCurrentTheme(normalized);
    setColors(preset.colors);
    try {
      localStorage.setItem("multi_crm_theme", normalized);
    } catch {
      // Ignore storage errors in restricted contexts.
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(isDark ? "light" : "dark");
  }, [isDark, setTheme]);

  const updateColor = (key: keyof ThemeColors, value: string) => {
    setColors((prev) => ({ ...prev, [key]: value }));
  };

  return (
    <ThemeContext.Provider
      value={{
        currentTheme,
        isDark,
        setTheme,
        toggleTheme,
        colors,
        updateColor,
        presets: THEME_PRESETS,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
