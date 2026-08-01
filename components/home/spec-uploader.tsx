"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertCircle,
  Clock,
  FileJson,
  GitBranch,
  Globe,
  Loader2,
  Sparkles,
  Upload,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { getRecents, useSwaggerFlow, type RecentProject } from "@/lib/store"
import { SAMPLE_SPEC } from "@/lib/openapi/sample-spec"
import { cn } from "@/lib/utils"

export function SpecUploader() {
  const router = useRouter()
  const loadFromText = useSwaggerFlow((s) => s.loadFromText)
  const [dragging, setDragging] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [url, setUrl] = useState("")
  const [pasted, setPasted] = useState("")
  const [recents, setRecents] = useState<RecentProject[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    setRecents(getRecents())
  }, [])

  const openSpec = useCallback(
    (rawText: string, name?: string) => {
      setError(null)
      setLoading(true)
      // let the spinner paint before parsing large specs
      requestAnimationFrame(() => {
        try {
          loadFromText(rawText, name)
          router.push("/studio")
        } catch (e) {
          setError(e instanceof Error ? e.message : "Failed to parse specification")
          setLoading(false)
        }
      })
    },
    [loadFromText, router],
  )

  const handleFiles = useCallback(
    (files: FileList | null) => {
      const file = files?.[0]
      if (!file) return
      setError(null)
      const reader = new FileReader()
      reader.onload = () => openSpec(String(reader.result), file.name.replace(/\.(json|ya?ml)$/i, ""))
      reader.onerror = () => setError("Could not read file")
      reader.readAsText(file)
    },
    [openSpec],
  )

  const handleUrlImport = useCallback(async () => {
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
      openSpec(data.content)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to fetch specification")
      setLoading(false)
    }
  }, [url, openSpec])

  return (
    <div className="w-full max-w-2xl">
      <div className="rounded-2xl border border-border bg-card/70 p-1.5 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.7)] backdrop-blur">
        <Tabs defaultValue="upload">
          <TabsList className="w-full justify-start gap-1 bg-transparent px-2 pt-2">
            <TabsTrigger value="upload" className="gap-1.5 text-xs">
              <Upload className="size-3.5" aria-hidden />
              Upload
            </TabsTrigger>
            <TabsTrigger value="url" className="gap-1.5 text-xs">
              <Globe className="size-3.5" aria-hidden />
              URL / GitHub
            </TabsTrigger>
            <TabsTrigger value="paste" className="gap-1.5 text-xs">
              <FileJson className="size-3.5" aria-hidden />
              Paste
            </TabsTrigger>
            <TabsTrigger value="recent" className="gap-1.5 text-xs">
              <Clock className="size-3.5" aria-hidden />
              Recent
            </TabsTrigger>
          </TabsList>

          <TabsContent value="upload" className="p-4">
            <button
              type="button"
              aria-label="Upload a Swagger or OpenAPI file"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                handleFiles(e.dataTransfer.files)
              }}
              className={cn(
                "flex min-h-52 w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed transition-colors",
                dragging
                  ? "border-primary bg-primary/10"
                  : "border-border bg-background/40 hover:border-primary/50 hover:bg-primary/5",
              )}
            >
              <div className="flex size-12 items-center justify-center rounded-xl border border-border bg-secondary text-primary">
                {loading ? (
                  <Loader2 className="size-5 animate-spin" aria-hidden />
                ) : (
                  <Upload className="size-5" aria-hidden />
                )}
              </div>
              <div className="text-center">
                <p className="text-sm font-medium text-foreground">
                  {dragging ? "Drop it here" : "Drag & drop your spec"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  swagger.json · swagger.yaml · openapi.json · openapi.yaml
                </p>
              </div>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.yaml,.yml,application/json"
              className="sr-only"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </TabsContent>

          <TabsContent value="url" className="p-4">
            <div className="flex min-h-52 flex-col justify-center gap-3">
              <label htmlFor="spec-url" className="text-xs font-medium text-muted-foreground">
                Spec URL or GitHub file link
              </label>
              <Input
                id="spec-url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.nativeEvent.isComposing && e.keyCode !== 229) handleUrlImport()
                }}
                placeholder="https://petstore3.swagger.io/api/v3/openapi.json"
                className="font-mono text-xs"
              />
              <div className="flex items-center gap-2">
                <Button onClick={handleUrlImport} disabled={loading || !url.trim()} className="gap-1.5">
                  {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Globe className="size-3.5" aria-hidden />}
                  Import
                </Button>
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <GitBranch className="size-3.5" aria-hidden />
                  GitHub blob links are converted automatically
                </p>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="paste" className="p-4">
            <div className="flex flex-col gap-3">
              <Textarea
                value={pasted}
                onChange={(e) => setPasted(e.target.value)}
                placeholder={'{\n  "openapi": "3.0.0",\n  "info": { "title": "My API" },\n  ...\n}'}
                aria-label="Paste JSON or YAML specification"
                className="min-h-40 resize-none font-mono text-xs"
              />
              <Button
                onClick={() => openSpec(pasted)}
                disabled={loading || !pasted.trim()}
                className="self-start gap-1.5"
              >
                {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <FileJson className="size-3.5" aria-hidden />}
                Visualize
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="recent" className="p-4">
            {recents.length === 0 ? (
              <div className="flex min-h-52 flex-col items-center justify-center gap-2 text-center">
                <Clock className="size-6 text-muted-foreground" aria-hidden />
                <p className="text-sm text-muted-foreground">No recent projects yet</p>
              </div>
            ) : (
              <ul className="flex max-h-64 flex-col gap-2 overflow-y-auto">
                {recents.map((r) => (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => openSpec(r.rawText, r.name)}
                      className="flex w-full items-center justify-between rounded-lg border border-border bg-background/40 px-3 py-2.5 text-left transition-colors hover:border-primary/50 hover:bg-primary/5"
                    >
                      <span className="truncate text-sm font-medium text-foreground">{r.name}</span>
                      <span className="ml-3 shrink-0 font-mono text-xs text-muted-foreground">
                        {r.endpointCount} endpoints · {r.schemaCount} schemas
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {error && (
        <p role="alert" className="mt-3 flex items-center gap-2 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          <AlertCircle className="size-3.5 shrink-0" aria-hidden />
          {error}
        </p>
      )}

      <div className="mt-4 flex items-center justify-center">
        <Button
          variant="ghost"
          onClick={() => openSpec(SAMPLE_SPEC, "TaskFlow API (Sample)")}
          disabled={loading}
          className="gap-1.5 text-muted-foreground hover:text-foreground"
        >
          <Sparkles className="size-3.5 text-primary" aria-hidden />
          No spec handy? Explore the TaskFlow sample API
        </Button>
      </div>
    </div>
  )
}
