"use client"

import { useRef, useState } from "react"
import { FileJson, Globe, Loader2, Network, Sparkles, Upload } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { SAMPLE_SPEC } from "@/lib/openapi/sample-spec"
import { cn } from "@/lib/utils"

export function SpecFallback({
  title,
  description,
  onLoad,
}: {
  title: string
  description: string
  onLoad: (rawText: string, name?: string) => unknown
}) {
  const [tab, setTab] = useState<"paste" | "url">("paste")
  const [pasted, setPasted] = useState("")
  const [url, setUrl] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handlePaste = () => {
    if (!pasted.trim()) return
    setError(null)
    if (!onLoad(pasted)) setError("Could not parse that specification")
  }

  const handleUrl = async () => {
    if (!url.trim()) return
    setError(null)
    setLoading(true)
    try {
      const res = await fetch("/api/fetch-spec", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Failed to fetch spec")
      onLoad(data.content)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch specification")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-16">
      <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border border-border bg-card text-primary">
        <Network className="size-5" aria-hidden />
      </div>
      <h1 className="text-center text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
      <p className="mt-2 max-w-md text-center text-sm leading-relaxed text-muted-foreground">{description}</p>

      <div className="mt-8 w-full max-w-2xl rounded-2xl border border-border bg-card/70 p-4 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.7)] backdrop-blur">
        <div className="mb-3 flex w-fit rounded-lg bg-muted p-0.5">
          <button
            type="button"
            onClick={() => setTab("paste")}
            className={cn(
              "rounded-md px-3 py-1 text-xs font-medium transition-colors",
              tab === "paste" ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            Paste spec
          </button>
          <button
            type="button"
            onClick={() => setTab("url")}
            className={cn(
              "rounded-md px-3 py-1 text-xs font-medium transition-colors",
              tab === "url" ? "bg-background text-foreground" : "text-muted-foreground hover:text-foreground",
            )}
          >
            URL / GitHub
          </button>
        </div>

        {tab === "paste" ? (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                const file = e.dataTransfer.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => {
                  const text = String(reader.result)
                  if (!onLoad(text, file.name)) setError("Could not parse that specification")
                }
                reader.readAsText(file)
              }}
              className={cn(
                "flex items-center justify-center gap-2 rounded-xl border border-dashed px-3 py-4 text-xs transition-colors",
                dragging ? "border-primary bg-primary/10" : "border-border hover:border-primary/50",
              )}
            >
              <Upload className="size-3.5 text-primary" aria-hidden />
              Drop a JSON/YAML file here
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.yaml,.yml,application/json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) return
                const reader = new FileReader()
                reader.onload = () => {
                  const text = String(reader.result)
                  if (!onLoad(text, file.name)) setError("Could not parse that specification")
                }
                reader.readAsText(file)
              }}
            />
            <Textarea
              value={pasted}
              onChange={(e) => setPasted(e.target.value)}
              placeholder='{"openapi":"3.0.0","info":{"title":"My API"},...}'
              className="min-h-40 resize-none font-mono text-xs"
            />
            <div className="flex items-center gap-2">
              <Button onClick={handlePaste} disabled={!pasted.trim()}>
                <FileJson className="size-3.5" aria-hidden />
                Continue
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  if (onLoad(SAMPLE_SPEC, "TaskFlow API (Sample)")) setError(null)
                }}
                className="gap-1.5 text-muted-foreground hover:text-foreground"
              >
                <Sparkles className="size-3.5 text-primary" aria-hidden />
                Use sample API
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            <label htmlFor="spec-url" className="text-xs font-medium text-muted-foreground">
              Spec URL or GitHub file link
            </label>
            <Input
              id="spec-url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) handleUrl()
              }}
              placeholder="https://petstore3.swagger.io/api/v3/openapi.json"
              className="font-mono text-xs"
            />
            <Button onClick={handleUrl} disabled={loading || !url.trim()}>
              {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Globe className="size-3.5" aria-hidden />}
              Import
            </Button>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-3 text-xs text-destructive">
            {error}
          </p>
        )}
      </div>
    </div>
  )
}
