"use client";

import React, { createContext, useContext, useEffect, useState } from "react";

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

const ENTERPRISE_LIGHT_COLORS: ThemeColors = {
  crmBase: "#F8FAFC",
  crmSurface: "#FFFFFF",
  crmCard: "#FFFFFF",
  crmInner: "#F1F5F9",
  primaryCyan: "#2563EB",
  secondaryPink: "#4F46E5",
  tertiaryPurple: "#4F46E5",
  crmText: "#0F172A",
  crmTextMuted: "#64748B",
};

export const THEME_PRESETS: Record<string, ThemeDefinition> = {
  lumina: {
    name: "lumina",
    label: "Enterprise Light (Default)",
    colors: ENTERPRISE_LIGHT_COLORS,
  },
  light: {
    name: "light",
    label: "Enterprise Light",
    colors: ENTERPRISE_LIGHT_COLORS,
  },
};

interface ThemeContextType {
  currentTheme: string;
  setTheme: (themeName: string) => void;
  colors: ThemeColors;
  updateColor: (key: keyof ThemeColors, value: string) => void;
  presets: typeof THEME_PRESETS;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [currentTheme, setCurrentTheme] = useState<string>("lumina");
  const [colors, setColors] = useState<ThemeColors>(ENTERPRISE_LIGHT_COLORS);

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
    root.style.colorScheme = "light";
    root.setAttribute("data-theme", currentTheme);
  }, [colors, currentTheme]);

  const setTheme = (themeName: string) => {
    if (THEME_PRESETS[themeName]) {
      setCurrentTheme(themeName);
      setColors(THEME_PRESETS[themeName].colors);
      try {
        localStorage.setItem("multi_crm_theme", themeName);
      } catch {
        // Ignore storage errors in restricted contexts.
      }
    }
  };

  const updateColor = (key: keyof ThemeColors, value: string) => {
    setColors((prev) => ({ ...prev, [key]: value }));
    setCurrentTheme("custom");
  };

  return (
    <ThemeContext.Provider
      value={{
        currentTheme,
        setTheme,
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
