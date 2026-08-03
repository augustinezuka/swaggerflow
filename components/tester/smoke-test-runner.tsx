"use client"

import { useRef, useState } from "react"
import { CheckCircle2, ChevronDown, ChevronRight, Copy, Loader2, Play, Square, XCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { ParsedSpec } from "@/lib/openapi/types"
import { buildRESTRequest, headersToObject, sendRequest, type AuthConfig, type TesterRequest } from "@/lib/testing/request"
import { resolveSampleForContentType, sampleForParameter } from "@/lib/testing/sample"
import { cn } from "@/lib/utils"

interface RunResult {
  key: string
  method: string
  path: string
  status: number
  ok: boolean
  ms: number
  error?: string
  request?: TesterRequest
}

export function SmokeTestRunner({
  open,
  onOpenChange,
  spec,
  baseUrl,
  auth,
  onReplay,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  spec: ParsedSpec
  baseUrl: string
  auth: AuthConfig
  onReplay?: (epKey: string) => void
}) {
  const [results, setResults] = useState<RunResult[]>([])
  const [running, setRunning] = useState(false)
  const [current, setCurrent] = useState(0)
  const [expanded, setExpanded] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const abortRef = useRef(false)

  const total = spec.endpoints.length
  const passed = results.filter((r) => r.ok).length
  const failed = results.length - passed

  const run = async () => {
    setResults([])
    setCurrent(0)
    setExpanded(null)
    abortRef.current = false
    setRunning(true)
    for (let i = 0; i < spec.endpoints.length; i++) {
      if (abortRef.current) break
      const ep = spec.endpoints[i]
      setCurrent(i + 1)

      const pathParams: Record<string, string> = {}
      for (const name of ep.pathParams) {
        const param = ep.parameters.find((p) => p.in === "path" && p.name === name)
        pathParams[name] = param ? sampleForParameter(param, spec.schemas) : "sample"
      }
      const queryParams: Record<string, string> = {}
      for (const param of ep.parameters) {
        if (param.in === "query" && param.required) {
          queryParams[param.name] = sampleForParameter(param, spec.schemas)
        }
      }
      const body =
        ep.requestSchemaRef && ep.method !== "get"
          ? resolveSampleForContentType(ep.requestContentType, ep.requestSchemaRef, spec.schemas)
          : null

      const request = buildRESTRequest(ep, {
        baseUrl,
        pathParams,
        queryParams,
        headers: [],
        body,
        auth,
        schemes: spec.securitySchemes,
      })

      const result: RunResult = {
        key: ep.id,
        method: ep.method.toUpperCase(),
        path: ep.path,
        status: 0,
        ok: false,
        ms: 0,
        request,
      }
      try {
        const res = await sendRequest(request)
        result.status = res.status
        result.ok = res.ok
        result.ms = res.ms
      } catch (e) {
        result.error = e instanceof Error ? e.message : "Request failed"
      }
      setResults((prev) => [...prev, result])
    }
    setRunning(false)
  }

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(id)
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!running) onOpenChange(v)
      }}
    >
      <DialogContent className="max-w-3xl">
        <DialogHeader>
          <DialogTitle>Auto-test suite</DialogTitle>
          <DialogDescription>
            Pings every endpoint in the spec with sample payloads (including request bodies) against{" "}
            <span className="font-mono text-foreground">{baseUrl || "the base URL"}</span>. Click any row to
            inspect the exact request that was sent.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{total} endpoints</span>
          {running && (
            <span className="flex items-center gap-1">
              <Loader2 className="size-3 animate-spin" aria-hidden />
              {current}/{total}
            </span>
          )}
          {!running && results.length > 0 && (
            <>
              <span className="flex items-center gap-1 text-node-schema">
                <CheckCircle2 className="size-3" aria-hidden />
                {passed} passed
              </span>
              <span className={cn("flex items-center gap-1", failed > 0 ? "text-destructive" : "text-node-schema")}>
                <XCircle className="size-3" aria-hidden />
                {failed} failed
              </span>
            </>
          )}
        </div>

        <div className="h-64">
          {results.length === 0 && !running ? (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground">
              Nothing run yet — press Run to start.
            </div>
          ) : (
            <ScrollArea className="h-full rounded-lg border border-border/60 bg-[#080c13]">
              <ul className="divide-y divide-border/40">
                {results.map((r) => (
                  <li key={r.key}>
                    <button
                      type="button"
                      onClick={() => setExpanded(expanded === r.key ? null : r.key)}
                      className="flex w-full items-center gap-2 px-3 py-1.5 text-left font-mono text-[11px] hover:bg-white/[0.02]"
                    >
                      {expanded === r.key ? (
                        <ChevronDown className="size-3 shrink-0 text-muted-foreground" aria-hidden />
                      ) : (
                        <ChevronRight className="size-3 shrink-0 text-muted-foreground" aria-hidden />
                      )}
                      <span className={cn("w-3 shrink-0", r.ok ? "text-node-schema" : "text-destructive")}>
                        {r.ok ? <CheckCircle2 className="size-3" aria-hidden /> : <XCircle className="size-3" aria-hidden />}
                      </span>
                      <span className="w-12 shrink-0 text-muted-foreground">{r.method}</span>
                      <span className="min-w-0 flex-1 truncate text-[#c9d4e8]">{r.path}</span>
                      {r.request?.body ? (
                        <span className="hidden shrink-0 rounded bg-node-endpoint/10 px-1.5 py-0.5 text-[9px] text-node-endpoint sm:inline">
                          body
                        </span>
                      ) : null}
                      {r.error ? (
                        <span className="w-36 shrink-0 truncate text-right text-[10px] text-destructive" title={r.error}>
                          {r.error}
                        </span>
                      ) : (
                        <span className={cn("w-20 shrink-0 text-right", r.ok ? "text-node-schema" : "text-destructive")}>
                          {r.ok ? r.status : `${r.status}`} · {r.ms}ms
                        </span>
                      )}
                    </button>

                    {expanded === r.key && r.request && (
                      <div className="border-t border-border/40 bg-[#0a0f18] px-4 py-3">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Request</p>
                            <p className="mt-1 font-mono text-[11px] break-all text-[#c9d4e8]">
                              <span className="font-semibold text-primary">{r.request.method}</span> {r.request.url}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => copyText(`req-${r.key}`, `${r.request!.method} ${r.request!.url}\n${Object.entries(headersToObject(r.request!.headers))
                              .map(([k, v]) => `${k}: ${v}`)
                              .join("\n")}\n\n${r.request!.body ?? ""}`)}
                            title="Copy request"
                          >
                            {copied === `req-${r.key}` ? <CheckCircle2 className="size-3.5 text-node-schema" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
                          </Button>
                        </div>

                        {r.request.headers.filter((h) => h.enabled && h.key).length > 0 && (
                          <div className="mt-2">
                            <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Headers</p>
                            <pre className="mt-1 overflow-x-auto font-mono text-[10.5px] leading-relaxed text-muted-foreground">
                              {r.request.headers
                                .filter((h) => h.enabled && h.key)
                                .map((h) => `${h.key}: ${h.value}`)
                                .join("\n")}
                            </pre>
                          </div>
                        )}

                        <div className="mt-2">
                          <p className="text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">Request body</p>
                          <pre className="mt-1 overflow-x-auto rounded-md border border-border/50 bg-[#080c13] p-2 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap text-[#c9d4e8]">
                            {r.request.body || "(no body)"}
                          </pre>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </ScrollArea>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => {
              abortRef.current = true
            }}
            disabled={!running}
            className="gap-1.5"
          >
            <Square className="size-3.5" aria-hidden />
            Stop
          </Button>
          <Button onClick={run} disabled={running || total === 0} className="gap-1.5">
            {running ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Play className="size-3.5" aria-hidden />}
            {running ? `Running ${current}/${total}…` : "Run smoke tests"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
