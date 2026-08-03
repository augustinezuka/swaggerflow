"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clipboard,
  Copy,
  Download,
  FileCode2,
  FileDown,
  FileText,
  FlaskConical,
  Loader2,
  Network,
  Package,
  Settings2,
  Sparkles,
  XCircle,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { ThemeControls } from "@/components/theme/theme-controls"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import {
  buildOrvalConfig,
  buildSmokeTest,
  CLIENT_GROUPS,
  CLIENT_OPTIONS,
  HTTP_CLIENT_OPTIONS,
  type CodegenClient,
  type CodegenHttpClient,
  type CodegenMode,
} from "@/lib/codegen/generate"
import { downloadText } from "@/lib/openapi/export"
import { cn } from "@/lib/utils"

interface GeneratedFile {
  path: string
  content: string
}

interface CodegenResult {
  files: GeneratedFile[]
  client: string
  mode: string
  packageName: string
}

export function CodegenShell({ project }: { project: SwaggerFlowProject }) {
  const [client, setClient] = useState<CodegenClient>("fetch")
  const [httpClient, setHttpClient] = useState<CodegenHttpClient>("fetch")
  const [mode, setMode] = useState<CodegenMode>("single")
  const [baseUrl, setBaseUrl] = useState(project.spec.servers[0]?.url ?? "")
  const [mock, setMock] = useState(false)
  const [packageName, setPackageName] = useState("api")
  const [generating, setGenerating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<CodegenResult | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const httpClients = HTTP_CLIENT_OPTIONS[client] ?? ["fetch", "axios"]
  const clientUsesHttpClient = httpClients.length > 0 && client !== "fetch" && client !== "axios" && client !== "axios-functions"

  const selectedFile = useMemo(
    () => result?.files.find((f) => f.path === selected) ?? result?.files[0] ?? null,
    [result, selected],
  )

  const smokeTest = useMemo(() => buildSmokeTest(project.spec, baseUrl), [project, baseUrl])
  const orvalConfig = useMemo(
    () => buildOrvalConfig(project.spec, { client, mode, baseUrl, mock, httpClient }, packageName),
    [project, client, mode, baseUrl, mock, httpClient, packageName],
  )

  const generate = async () => {
    setGenerating(true)
    setError(null)
    setResult(null)
    setCopied(false)
    try {
      const res = await fetch("/api/codegen", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spec: project.rawText,
          client,
          mode,
          httpClient: clientUsesHttpClient ? httpClient : undefined,
          baseUrl,
          mock,
          packageName,
        }),
      })
      const data = (await res.json()) as CodegenResult & { error?: string }
      if (!res.ok) throw new Error(data.error ?? "Code generation failed")
      setResult(data)
      setSelected(data.files[0]?.path ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Code generation failed")
    } finally {
      setGenerating(false)
    }
  }

  const copySelected = async () => {
    if (!selectedFile) return
    try {
      await navigator.clipboard.writeText(selectedFile.content)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  const downloadAll = () => {
    if (!result) return
    for (const file of result.files) {
      const name = file.path.split("/").pop() ?? file.path
      downloadText(name, file.content, "text/typescript")
    }
  }

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex flex-wrap items-center gap-2 border-b border-border bg-card/60 px-3 py-2 backdrop-blur">
        <Link
          href="/"
          className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <ArrowLeft className="size-3.5" aria-hidden />
          <Network className="size-3.5 text-primary" aria-hidden />
          <span className="max-w-40 truncate font-medium text-foreground">{project.name}</span>
        </Link>
        <div className="flex items-center gap-1.5 rounded-lg border border-border bg-secondary/50 px-2.5 py-1 text-xs text-muted-foreground">
          <Package className="size-3.5 text-primary" aria-hidden />
          Code Generator
          <span className="rounded bg-primary/15 px-1 py-px font-mono text-[10px] text-primary">Orval</span>
        </div>
        <div className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
          <ThemeControls />
          {project.spec.info.openapiVersion && (
            <span className="font-mono">{project.spec.info.openapiVersion}</span>
          )}
          <span className="text-border">·</span>
          <span>{project.spec.endpoints.length} endpoints</span>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-80 shrink-0 flex-col gap-3 overflow-y-auto border-r border-border bg-card/30 p-3">
          <div>
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Settings2 className="size-3.5 text-muted-foreground" aria-hidden />
              Client generator
            </h2>
            <div className="flex flex-col gap-2">
              {(["http", "hooks", "validation"] as const).map((group) => (
                <div key={group} className="flex flex-col gap-1">
                  <p className="text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">{CLIENT_GROUPS[group]}</p>
                  {CLIENT_OPTIONS.filter((opt) => opt.group === group).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setClient(opt.value)}
                      className={cn(
                        "flex items-center justify-between rounded-lg border px-2.5 py-2 text-left transition-colors",
                        client === opt.value
                          ? "border-primary/40 bg-primary/10"
                          : "border-border bg-background/40 hover:border-primary/30",
                      )}
                    >
                      <span>
                        <span className="block text-xs font-medium text-foreground">{opt.label}</span>
                        <span className="block text-[11px] text-muted-foreground">{opt.hint}</span>
                      </span>
                      {client === opt.value && <Check className="size-3.5 text-primary" aria-hidden />}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="codegen-mode">
              Output mode
            </label>
            <select
              id="codegen-mode"
              value={mode}
              onChange={(e) => setMode(e.target.value as CodegenMode)}
              className="h-8 w-full rounded-lg border border-input bg-background/40 px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <option value="single">Single file</option>
              <option value="split">Split (impl + schemas + mocks)</option>
              <option value="tags">Tags (one file per tag)</option>
              <option value="tags-split">Tags split (folder per tag)</option>
            </select>
          </div>

          {clientUsesHttpClient && (
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground" htmlFor="codegen-http">
                HTTP client
              </label>
              <select
                id="codegen-http"
                value={httpClient}
                onChange={(e) => setHttpClient(e.target.value as CodegenHttpClient)}
                className="h-8 w-full rounded-lg border border-input bg-background/40 px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {httpClients.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="codegen-base">
              Base URL
            </label>
            <Input
              id="codegen-base"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              placeholder={project.spec.servers[0]?.url ?? "https://api.example.com"}
              className="font-mono text-xs"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-muted-foreground" htmlFor="codegen-pkg">
              Package / output name
            </label>
            <Input
              id="codegen-pkg"
              value={packageName}
              onChange={(e) => setPackageName(e.target.value)}
              className="font-mono text-xs"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-background/40 px-2.5 py-2 text-xs text-muted-foreground hover:border-primary/30">
            <input
              type="checkbox"
              checked={mock}
              onChange={(e) => setMock(e.target.checked)}
              className="size-3.5 accent-[var(--primary)]"
            />
            Generate MSW mock handlers
          </label>

          <Button onClick={generate} disabled={generating} className="gap-1.5">
            {generating ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
            {generating ? "Generating…" : "Generate client"}
          </Button>

          {error && (
            <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
              <XCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {error}
            </p>
          )}

          <div className="mt-1 border-t border-border pt-3">
            <h2 className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <FlaskConical className="size-3.5 text-muted-foreground" aria-hidden />
              Auto-test suite
            </h2>
            <p className="mb-2 text-[11px] leading-relaxed text-muted-foreground">
              Generates a runnable Node smoke test that pings every endpoint in the spec.
            </p>
            <div className="flex flex-col gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className="justify-start text-xs"
                onClick={() => downloadText("smoke-test.mjs", smokeTest, "text/javascript")}
              >
                <FileDown className="size-3.5" aria-hidden />
                smoke-test.mjs
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="justify-start font-mono text-xs"
                onClick={() => downloadText("orval.config.ts", orvalConfig, "text/typescript")}
              >
                <FileCode2 className="size-3.5" aria-hidden />
                orval.config.ts
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="justify-start text-xs"
                onClick={() => downloadText(`spec.${project.format}`, project.rawText, project.format === "json" ? "application/json" : "text/yaml")}
              >
                <FileText className="size-3.5" aria-hidden />
                spec.{project.format}
              </Button>
            </div>
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          {!result ? (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
              <div className="flex size-14 items-center justify-center rounded-2xl border border-border bg-secondary text-primary">
                <FileCode2 className="size-6" aria-hidden />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Nothing generated yet</p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Pick a generator on the left and hit “Generate client”. SwaggerFlow runs Orval on the
                  server and streams the typed client back — no installs required.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card/30 px-3 py-2">
                <div className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
                  {result.files.map((file) => (
                    <button
                      key={file.path}
                      type="button"
                      onClick={() => setSelected(file.path)}
                      className={cn(
                        "shrink-0 rounded-md border px-2 py-1 font-mono text-[11px] transition-colors",
                        selectedFile?.path === file.path
                          ? "border-primary/40 bg-primary/10 text-primary"
                          : "border-border text-muted-foreground hover:border-primary/30 hover:text-foreground",
                      )}
                    >
                      {file.path.split("/").pop()}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="hidden items-center gap-1 rounded-md border border-border bg-secondary/50 px-1.5 py-1 font-mono text-[10px] text-muted-foreground sm:flex">
                    <CheckCircle2 className="size-3 text-node-schema" aria-hidden />
                    {result.files.length} file{result.files.length === 1 ? "" : "s"} · {result.client} · {result.mode}
                  </span>
                  <Button variant="ghost" size="icon-sm" onClick={copySelected} title="Copy file" className="gap-1.5">
                    {copied ? <Clipboard className="size-3.5 text-node-schema" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                  </Button>
                  <Button variant="ghost" size="icon-sm" onClick={downloadAll} title="Download all files">
                    <Download className="size-3.5" aria-hidden />
                  </Button>
                </div>
              </div>
              <ScrollArea className="min-h-0 flex-1 bg-[#0a0e16]">
                {selectedFile && (
                  <div className="p-0">
                    <div className="flex items-center gap-2 border-b border-border/60 px-4 py-1.5">
                      <span className="font-mono text-[11px] text-muted-foreground">{selectedFile.path}</span>
                    </div>
                    <pre className="overflow-x-auto p-4 font-mono text-[11.5px] leading-relaxed text-[#c9d4e8]">
                      {selectedFile.content}
                    </pre>
                  </div>
                )}
              </ScrollArea>
            </>
          )}
        </main>
      </div>
    </div>
  )
}
