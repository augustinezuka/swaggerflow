"use client"

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react"

export type Theme = "light" | "dark"

export const PRIMARY_PRESETS: { name: string; value: string }[] = [
  { name: "Blueprint", value: "#3b82f6" },
  { name: "Violet", value: "#7c3aed" },
  { name: "Emerald", value: "#10b981" },
  { name: "Cyan", value: "#06b6d4" },
  { name: "Amber", value: "#f59e0b" },
  { name: "Rose", value: "#f43f5e" },
]

export const THEME_KEY = "swaggerflow:theme"
export const PRIMARY_KEY = "swaggerflow:primary"

const PRIMARY_VARS = ["--primary", "--ring", "--chart-1", "--sidebar-primary", "--sidebar-ring"]

interface ThemeContextValue {
  theme: Theme
  primary: string
  setTheme: (theme: Theme) => void
  setPrimary: (hex: string) => void
}

const ThemeContext = createContext<ThemeContextValue | null>(null)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>("dark")
  const [primary, setPrimaryState] = useState(PRIMARY_PRESETS[0].value)

  useEffect(() => {
    const saved = localStorage.getItem(THEME_KEY)
    if (saved === "light" || saved === "dark") setThemeState(saved)
    const savedPrimary = localStorage.getItem(PRIMARY_KEY)
    if (savedPrimary && /^#[0-9a-f]{6}$/i.test(savedPrimary)) setPrimaryState(savedPrimary)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle("dark", theme === "dark")
    root.classList.toggle("light", theme === "light")
    root.style.colorScheme = theme
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // ignore
    }
  }, [theme])

  useEffect(() => {
    const root = document.documentElement
    for (const v of PRIMARY_VARS) root.style.setProperty(v, primary)
    try {
      localStorage.setItem(PRIMARY_KEY, primary)
    } catch {
      // ignore
    }
  }, [primary])

  const value = useMemo(
    () => ({ theme, primary, setTheme: setThemeState, setPrimary: setPrimaryState }),
    [theme, primary],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext)
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider")
  return ctx
}
