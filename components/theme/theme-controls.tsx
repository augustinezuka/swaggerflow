"use client"

import { Check, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { PRIMARY_PRESETS, useTheme } from "./theme-provider"
import { cn } from "@/lib/utils"

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const dark = theme === "dark"
  return (
    <Button
      variant="outline"
      size="sm"
      className={cn("gap-1.5 text-xs", className)}
      onClick={() => setTheme(dark ? "light" : "dark")}
      title={dark ? "Switch to light theme" : "Switch to dark theme"}
    >
      {dark ? <Sun className="size-3.5" aria-hidden /> : <Moon className="size-3.5" aria-hidden />}
      {dark ? "Light" : "Dark"}
    </Button>
  )
}

export function PrimaryColorPicker({ className }: { className?: string }) {
  const { primary, setPrimary } = useTheme()
  return (
    <div className={cn("flex items-center gap-1", className)} title="Accent color">
      {PRIMARY_PRESETS.map((p) => (
        <button
          key={p.value}
          type="button"
          onClick={() => setPrimary(p.value)}
          aria-label={`Set accent color ${p.name}`}
          title={p.name}
          className={cn(
            "flex size-6 items-center justify-center rounded-full border border-border transition-transform",
            primary === p.value ? "ring-2 ring-ring/50 scale-110" : "hover:scale-110",
          )}
          style={{ backgroundColor: p.value }}
        >
          {primary === p.value && <Check className="size-3 text-white" aria-hidden />}
        </button>
      ))}
    </div>
  )
}

export function ThemeControls({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <PrimaryColorPicker />
      <ThemeToggle />
    </div>
  )
}
