"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import {
  ArrowLeft,
  Bookmark,
  FlaskConical,
  History,
  List,
  Loader2,
  Network,
  Play,
  Plus,
  Save,
  Send,
  Trash2,
  X,
  Terminal,
  Waves,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { ThemeControls } from "@/components/theme/theme-controls"
import { cn } from "@/lib/utils"
import { EndpointList } from "./endpoint-list"
import { ResponseView } from "./response-view"
import { SmokeTestRunner } from "./smoke-test-runner"
import { WebSocketTestPanel } from "./websocket-test-panel"
import {
  applyAuth,
  buildGraphQLRequest,
  buildRESTRequest,
  EMPTY_AUTH,
  newHeader,
  sendRequest,
  toCurl,
  type AuthConfig,
  type HeaderEntry,
  type ResponseRecord,
  type TesterRequest,
} from "@/lib/testing/request"
import { resolveSampleForContentType, sampleForParameter } from "@/lib/testing/sample"
import type { ParsedEndpoint, ParsedSecurityScheme, SwaggerFlowProject } from "@/lib/openapi/types"

type Mode = "rest" | "graphql" | "raw" | "ws"
type SidebarTab = "endpoints" | "history" | "saved"

interface HistoryEntry {
  id: string
  ts: number
  method: string
  url: string
  status: number
  ok: boolean
  ms: number
  request?: TesterRequest
}

interface SavedRequest {
  id: string
  name: string
  ts: number
  request: TesterRequest
}

const HISTORY_KEY = "swaggerflow:tester:history"
const SAVED_KEY = "swaggerflow:tester:saved"

const MODE_LABELS: Record<Mode, string> = {
  rest: "REST",
  graphql: "GraphQL",
  raw: "Raw",
  ws: "WebSocket",
}

function loadJSON<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") as T
  } catch {
    return fallback
  }
}

function authForScheme(scheme: ParsedSecurityScheme | undefined): AuthConfig {
  if (!scheme) return EMPTY_AUTH
  if (scheme.type === "http" && scheme.scheme === "basic") return { ...EMPTY_AUTH, type: "basic" }
  if (scheme.type === "http") return { ...EMPTY_AUTH, type: "bearer" }
  if (scheme.type === "apiKey") {
    return {
      ...EMPTY_AUTH,
      type: "apiKey",
      apiKeyName: scheme.headerName ?? scheme.name,
      apiKeyIn: scheme.in === "query" ? "query" : "header",
    }
  }
  if (scheme.type === "oauth2" || scheme.type === "openIdConnect") return { ...EMPTY_AUTH, type: "oauth2" }
  return EMPTY_AUTH
}

export function TesterShell({ project, initialEndpointId }: { project: SwaggerFlowProject; initialEndpointId?: string }) {
  const spec = project.spec
  const [mode, setMode] = useState<Mode>("rest")
  const [sidebarTab, setSidebarTab] = useState<SidebarTab>("endpoints")
  const [selectedId, setSelectedId] = useState<string | null>(
    initialEndpointId && spec.endpoints.some((e) => e.id === initialEndpointId) ? initialEndpointId : null,
  )
  const selectedEp = spec.endpoints.find((e) => e.id === selectedId) ?? null

  const [baseUrl, setBaseUrl] = useState(spec.servers[0]?.url ?? "")
  const [pathParams, setPathParams] = useState<Record<string, string>>({})
  const [queryParams, setQueryParams] = useState<Record<string, string>>({})
  const [headers, setHeaders] = useState<HeaderEntry[]>(() => [newHeader("Accept", "application/json")])
  const [body, setBody] = useState("")
  const [authScheme, setAuthScheme] = useState<string>("none")
  const [auth, setAuth] = useState<AuthConfig>(EMPTY_AUTH)

  const [gqlUrl, setGqlUrl] = useState(spec.servers[0]?.url ?? "")
  const [gqlQuery, setGqlQuery] = useState("")
  const [gqlVariables, setGqlVariables] = useState("")

  const [rawMethod, setRawMethod] = useState("GET")
  const [rawUrl, setRawUrl] = useState("")

  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState<ResponseRecord | null>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [saved, setSaved] = useState<SavedRequest[]>([])
  const [savingOpen, setSavingOpen] = useState(false)
  const [saveName, setSaveName] = useState("")
  const [bodyError, setBodyError] = useState<string | null>(null)
  const [smokeOpen, setSmokeOpen] = useState(false)
  const [copiedCurl, setCopiedCurl] = useState(false)

  const schemesForEndpoint = useMemo(
    () => (selectedEp ? spec.securitySchemes.filter((s) => selectedEp.securitySchemes.includes(s.name)) : []),
    [selectedEp, spec.securitySchemes],
  )

  useEffect(() => {
    setHistory(loadJSON<HistoryEntry[]>(HISTORY_KEY, []))
    setSaved(loadJSON<SavedRequest[]>(SAVED_KEY, []))
  }, [])

  const selectEndpoint = useCallback(
    (ep: ParsedEndpoint) => {
      setSelectedId(ep.id)
      setResponse(null)
      setMode("rest")
      const pp: Record<string, string> = {}
      const qp: Record<string, string> = {}
      for (const p of ep.parameters) {
        if (p.in === "path") pp[p.name] = sampleForParameter(p, spec.schemas)
        if (p.in === "query") qp[p.name] = sampleForParameter(p, spec.schemas)
      }
      setPathParams(pp)
      setQueryParams(qp)
      setHeaders([newHeader("Accept", "application/json")])
      setBody(resolveSampleForContentType(ep.requestContentType, ep.requestSchemaRef, spec.schemas))
      const schemes = spec.securitySchemes.filter((s) => ep.securitySchemes.includes(s.name))
      if (schemes[0]) {
        setAuthScheme(schemes[0].name)
        setAuth(authForScheme(schemes[0]))
      } else {
        setAuthScheme("none")
        setAuth(EMPTY_AUTH)
      }
    },
    [spec],
  )

  useEffect(() => {
    if (!selectedEp && spec.endpoints.length > 0) {
      selectEndpoint(spec.endpoints.find((e) => e.id === initialEndpointId) ?? spec.endpoints[0])
    }
  }, [spec, selectedEp, selectEndpoint, initialEndpointId])

  const updateHeader = (id: string, patch: Partial<HeaderEntry>) => {
    setHeaders((prev) => prev.map((h) => (h.id === id ? { ...h, ...patch } : h)))
  }

  const recordResponse = (res: ResponseRecord, request: TesterRequest) => {
    setResponse(res)
    const entry: HistoryEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ts: Date.now(),
      method: request.method,
      url: request.url,
      status: res.status,
      ok: res.ok,
      ms: res.ms,
      request,
    }
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 40)
      try {
        localStorage.setItem(HISTORY_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const handleError = (e: unknown, request: TesterRequest) => {
    const message = e instanceof Error ? e.message : "Request failed"
    const res: ResponseRecord = {
      ok: false,
      status: 0,
      statusText: message,
      ms: 0,
      sizeBytes: 0,
      headers: [],
      body: message,
      contentType: null,
      url: request.url,
      method: request.method,
      ts: Date.now(),
    }
    recordResponse(res, request)
  }

  const sendREST = async () => {
    if (!selectedEp) return
    if (!validateJsonBody()) return
    setLoading(true)
    setResponse(null)
    try {
      const request = buildRESTRequest(selectedEp, {
        baseUrl,
        pathParams,
        queryParams,
        headers,
        body,
        auth,
        schemes: spec.securitySchemes,
      })
      recordResponse(await sendRequest(request), request)
    } catch (e) {
      handleError(e, {
        method: selectedEp.method.toUpperCase(),
        url: baseUrl + selectedEp.path,
        headers,
        body,
      })
    } finally {
      setLoading(false)
    }
  }

  const sendGraphQL = async () => {
    if (!gqlQuery.trim()) return
    setLoading(true)
    setResponse(null)
    try {
      const request = buildGraphQLRequest(gqlUrl, gqlQuery, gqlVariables, applyAuth(headers, auth, spec.securitySchemes))
      recordResponse(await sendRequest(request), request)
    } catch (e) {
      handleError(e, { method: "POST", url: gqlUrl, headers: applyAuth(headers, auth, spec.securitySchemes), body: gqlQuery })
    } finally {
      setLoading(false)
    }
  }

  const sendRaw = async () => {
    if (!validateJsonBody()) return
    setLoading(true)
    setResponse(null)
    const request: TesterRequest = {
      method: rawMethod.toUpperCase() || "GET",
      url: rawUrl,
      headers: applyAuth(headers, auth, spec.securitySchemes),
      body: body.trim() ? body : null,
    }
    try {
      recordResponse(await sendRequest(request), request)
    } catch (e) {
      handleError(e, request)
    } finally {
      setLoading(false)
    }
  }

  const validateJsonBody = (): boolean => {
    const trimmed = body.trim()
    if (!trimmed) {
      setBodyError(null)
      return true
    }
    const wantsJson =
      headers.some((h) => h.key.toLowerCase() === "content-type" && h.value.toLowerCase().includes("json")) ||
      !headers.some((h) => h.key.toLowerCase() === "content-type")
    if (!wantsJson) {
      setBodyError(null)
      return true
    }
    try {
      JSON.parse(trimmed)
      setBodyError(null)
      return true
    } catch (e) {
      setBodyError(e instanceof Error ? e.message : "Body is not valid JSON")
      return false
    }
  }

  const send = () => {
    if (mode === "ws") return
    if (mode === "graphql") sendGraphQL()
    else if (mode === "raw") sendRaw()
    else sendREST()
  }

  const currentRequest: TesterRequest | null = useMemo(() => {
    if (mode === "ws") return null
    if (mode === "graphql") {
      return buildGraphQLRequest(gqlUrl, gqlQuery, gqlVariables, applyAuth(headers, auth, spec.securitySchemes))
    }
    if (mode === "raw") {
      return { method: rawMethod, url: rawUrl, headers: applyAuth(headers, auth, spec.securitySchemes), body: body.trim() ? body : null }
    }
    if (!selectedEp) return null
    return buildRESTRequest(selectedEp, { baseUrl, pathParams, queryParams, headers, body, auth, schemes: spec.securitySchemes })
  }, [mode, gqlUrl, gqlQuery, gqlVariables, rawMethod, rawUrl, headers, auth, body, selectedEp, baseUrl, pathParams, queryParams, spec])

  const copyCurl = async () => {
    if (!currentRequest) return
    try {
      await navigator.clipboard.writeText(toCurl(currentRequest))
      setCopiedCurl(true)
      setTimeout(() => setCopiedCurl(false), 1500)
    } catch {
      // ignore
    }
  }

  const replay = (entry: HistoryEntry) => {
    if (!entry.request) return
    setMode("raw")
    setRawMethod(entry.request.method)
    setRawUrl(entry.request.url)
    setHeaders(entry.request.headers)
    setBody(entry.request.body ?? "")
    setResponse(null)
  }

  const saveRequest = () => {
    if (!currentRequest) return
    const name = saveName.trim() || `${currentRequest.method} ${currentRequest.url}`
    const item: SavedRequest = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      ts: Date.now(),
      request: currentRequest,
    }
    setSaved((prev) => {
      const next = [item, ...prev].slice(0, 40)
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
    setSaveName("")
    setSavingOpen(false)
  }

  const loadSaved = (item: SavedRequest) => {
    setMode("raw")
    setRawMethod(item.request.method)
    setRawUrl(item.request.url)
    setHeaders(item.request.headers)
    setBody(item.request.body ?? "")
    setResponse(null)
  }

  const deleteSaved = (id: string) => {
    setSaved((prev) => {
      const next = prev.filter((s) => s.id !== id)
      try {
        localStorage.setItem(SAVED_KEY, JSON.stringify(next))
      } catch {
        // ignore
      }
      return next
    })
  }

  const endpointSchemes = schemesForEndpoint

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
        <div className="flex rounded-lg border border-border bg-secondary/50 p-0.5">
          {(["rest", "graphql", "raw", "ws"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m)
                setResponse(null)
              }}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs transition-colors",
                mode === m ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {MODE_LABELS[m]}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          <ThemeControls />
          <Link href="/studio" className="rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            Studio
          </Link>
          <Link href="/codegen" className="rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
            Codegen
          </Link>
          <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => setSmokeOpen(true)}>
            <FlaskConical className="size-3.5" aria-hidden />
            Run smoke tests
          </Button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-72 shrink-0 flex-col border-r border-border bg-card/30">
          <div className="flex shrink-0 border-b border-border">
            <button
              type="button"
              onClick={() => setSidebarTab("endpoints")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors",
                sidebarTab === "endpoints" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <List className="size-3.5" aria-hidden />
              Endpoints
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab("history")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors",
                sidebarTab === "history" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <History className="size-3.5" aria-hidden />
              History
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab("saved")}
              className={cn(
                "flex flex-1 items-center justify-center gap-1.5 py-2 text-xs font-medium transition-colors",
                sidebarTab === "saved" ? "bg-primary/10 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Bookmark className="size-3.5" aria-hidden />
              Saved
            </button>
          </div>
          <div className="min-h-0 flex-1">
            {sidebarTab === "endpoints" ? (
              <EndpointList spec={spec} selectedId={selectedId} onSelect={selectEndpoint} />
            ) : sidebarTab === "saved" ? (
              <ScrollArea className="h-full">
                {saved.length === 0 ? (
                  <p className="p-4 text-center text-xs text-muted-foreground">
                    No saved requests — build one and hit “Save”.
                  </p>
                ) : (
                  <ul className="divide-y divide-border/50">
                    {saved.map((s) => (
                      <li key={s.id} className="group flex items-center gap-1 px-2 py-2 hover:bg-accent/60">
                        <button type="button" onClick={() => loadSaved(s)} className="min-w-0 flex-1 text-left">
                          <span className="block truncate text-[11px] font-medium text-foreground">{s.name}</span>
                          <span className="block truncate font-mono text-[10px] text-muted-foreground">
                            {s.request.method} {s.request.url}
                          </span>
                        </button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => deleteSaved(s.id)}
                          className="opacity-0 group-hover:opacity-100"
                          title="Delete saved request"
                        >
                          <Trash2 className="size-3" aria-hidden />
                        </Button>
                      </li>
                    ))}
                  </ul>
                )}
              </ScrollArea>
            ) : (
              <ScrollArea className="h-full">
                {history.length === 0 ? (
                  <p className="p-4 text-center text-xs text-muted-foreground">No requests sent yet</p>
                ) : (
                  <ul className="divide-y divide-border/50">
                    {history.map((h) => (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => replay(h)}
                          className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-accent/60"
                        >
                          <span
                            className={cn(
                              "w-12 shrink-0 font-mono text-[10px] font-semibold",
                              h.ok ? "text-node-schema" : "text-destructive",
                            )}
                          >
                            {h.status}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-mono text-[11px] text-foreground">{h.url}</span>
                            <span className="block text-[10px] text-muted-foreground">
                              {h.method} · {h.ms}ms · {new Date(h.ts).toLocaleTimeString()}
                            </span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </ScrollArea>
            )}
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1">
            <div className="flex min-w-0 flex-1 flex-col">
              {mode === "rest" && (
                <RestBuilder
                  ep={selectedEp}
                  baseUrl={baseUrl}
                  onBaseUrl={setBaseUrl}
                  pathParams={pathParams}
                  onPathParams={setPathParams}
                  queryParams={queryParams}
                  onQueryParams={setQueryParams}
                  headers={headers}
                  onHeaders={setHeaders}
                  onUpdateHeader={updateHeader}
                  body={body}
                  onBody={setBody}
                  bodyError={bodyError}
                  onFillSample={() => selectedEp && setBody(resolveSampleForContentType(selectedEp.requestContentType, selectedEp.requestSchemaRef, spec.schemas))}
                  authScheme={authScheme}
                  onAuthScheme={(name) => {
                    setAuthScheme(name)
                    setAuth(authForScheme(spec.securitySchemes.find((s) => s.name === name)))
                  }}
                  auth={auth}
                  onAuth={setAuth}
                  schemes={endpointSchemes}
                  allSchemes={spec.securitySchemes}
                />
              )}
              {mode === "graphql" && (
                <div className="flex flex-col gap-3 overflow-y-auto p-4">
                  <p className="text-xs text-muted-foreground">
                    GraphQL requests run as <span className="font-mono text-foreground">POST</span> with a JSON body of{" "}
                    <span className="font-mono">{"{ query, variables }"}</span>.
                  </p>
                  <Field label="Endpoint URL">
                    <Input value={gqlUrl} onChange={(e) => setGqlUrl(e.target.value)} className="font-mono text-xs" />
                  </Field>
                  <Field label="Query">
                    <Textarea
                      value={gqlQuery}
                      onChange={(e) => setGqlQuery(e.target.value)}
                      placeholder={"query { tasks { id title } }"}
                      className="min-h-44 resize-y font-mono text-xs"
                    />
                  </Field>
                  <Field label="Variables (JSON, optional)">
                    <Textarea
                      value={gqlVariables}
                      onChange={(e) => setGqlVariables(e.target.value)}
                      placeholder={"{\n  \"id\": \"1\"\n}"}
                      className="min-h-24 resize-y font-mono text-xs"
                    />
                  </Field>
                  <SharedRequestFields
                    headers={headers}
                    onHeaders={setHeaders}
                    onUpdateHeader={updateHeader}
                    authScheme={authScheme}
                    onAuthScheme={(name) => {
                      setAuthScheme(name)
                      setAuth(authForScheme(spec.securitySchemes.find((s) => s.name === name)))
                    }}
                    auth={auth}
                    onAuth={setAuth}
                    allSchemes={spec.securitySchemes}
                    schemeOptions={spec.securitySchemes}
                  />
                </div>
              )}
              {mode === "raw" && (
                <div className="flex flex-col gap-3 overflow-y-auto p-4">
                  <div className="flex gap-2">
                    <select
                      value={rawMethod}
                      onChange={(e) => setRawMethod(e.target.value)}
                      className="h-8 w-28 shrink-0 rounded-lg border border-input bg-background/40 px-2 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                    <Input value={rawUrl} onChange={(e) => setRawUrl(e.target.value)} placeholder="https://api.example.com/resource" className="flex-1 font-mono text-xs" />
                  </div>
                  <Field label="Body">
                    <Textarea value={body} onChange={(e) => setBody(e.target.value)} placeholder='{"key": "value"}' className="min-h-44 resize-y font-mono text-xs" />
                  </Field>
                  <SharedRequestFields
                    headers={headers}
                    onHeaders={setHeaders}
                    onUpdateHeader={updateHeader}
                    authScheme={authScheme}
                    onAuthScheme={(name) => {
                      setAuthScheme(name)
                      setAuth(authForScheme(spec.securitySchemes.find((s) => s.name === name)))
                    }}
                    auth={auth}
                    onAuth={setAuth}
                    allSchemes={spec.securitySchemes}
                    schemeOptions={spec.securitySchemes}
                  />
                </div>
              )}
              {mode === "ws" && <WebSocketTestPanel />}

              <div className="flex shrink-0 flex-wrap items-center gap-2 border-t border-border bg-card/40 px-3 py-2">
                {mode === "ws" ? (
                  <p className="text-xs text-muted-foreground">
                    WebSocket testing lives in the panel above — connect, then send messages with Ctrl+Enter.
                  </p>
                ) : (
                  <>
                    <Button onClick={send} disabled={loading} className="gap-1.5">
                      {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
                      {loading ? "Sending…" : "Send"}
                    </Button>
                    {currentRequest && (
                      <Button onClick={() => setSavingOpen((v) => !v)} variant="outline" size="sm" className="gap-1.5 text-xs">
                        <Save className="size-3.5" aria-hidden />
                        Save request
                      </Button>
                    )}
                    <Button variant="outline" size="sm" onClick={copyCurl} disabled={!currentRequest} className="gap-1.5 text-xs">
                      <Terminal className="size-3.5" aria-hidden />
                      {copiedCurl ? "Copied!" : "Copy curl"}
                    </Button>
                    {savingOpen && (
                      <div className="flex w-full flex-wrap items-center gap-2 pt-1 sm:w-auto">
                        <Input
                          value={saveName}
                          onChange={(e) => setSaveName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") saveRequest()
                          }}
                          placeholder="Request name (optional)"
                          className="h-8 w-56 font-mono text-xs"
                        />
                        <Button variant="ghost" size="sm" onClick={saveRequest} className="gap-1.5 text-xs">
                          <Save className="size-3.5" aria-hidden />
                          Save
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <aside className="hidden w-[min(34rem,44vw)] shrink-0 border-l border-border lg:block">
              <ResponseView response={response} loading={loading} />
            </aside>
          </div>
        </main>
      </div>

      <SmokeTestRunner
        open={smokeOpen}
        onOpenChange={setSmokeOpen}
        spec={spec}
        baseUrl={baseUrl}
        auth={auth}
        onReplay={(key) => {
          const ep = spec.endpoints.find((e) => e.id === key)
          if (ep) selectEndpoint(ep)
        }}
      />
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  )
}

function SharedRequestFields({
  headers,
  onHeaders,
  onUpdateHeader,
  auth,
  onAuth,
  authScheme,
  onAuthScheme,
  allSchemes,
  schemeOptions,
}: {
  headers: HeaderEntry[]
  onHeaders: (h: HeaderEntry[]) => void
  onUpdateHeader: (id: string, patch: Partial<HeaderEntry>) => void
  auth: AuthConfig
  onAuth: (a: AuthConfig) => void
  authScheme: string
  onAuthScheme: (name: string) => void
  allSchemes: ParsedSecurityScheme[]
  schemeOptions: ParsedSecurityScheme[]
}) {
  return (
    <>
      <HeaderEditor headers={headers} onHeaders={onHeaders} onUpdateHeader={onUpdateHeader} />
      <AuthEditor
        auth={auth}
        onAuth={onAuth}
        authScheme={authScheme}
        onAuthScheme={onAuthScheme}
        allSchemes={allSchemes}
        schemeOptions={schemeOptions}
      />
    </>
  )
}

function HeaderEditor({
  headers,
  onHeaders,
  onUpdateHeader,
}: {
  headers: HeaderEntry[]
  onHeaders: (h: HeaderEntry[]) => void
  onUpdateHeader: (id: string, patch: Partial<HeaderEntry>) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">Headers</span>
      <div className="flex flex-col gap-1">
        {headers.map((h) => (
          <div key={h.id} className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={h.enabled}
              onChange={(e) => onUpdateHeader(h.id, { enabled: e.target.checked })}
              className="size-3.5 shrink-0 accent-[var(--primary)]"
              aria-label={`Enable header ${h.key || "(unnamed)"}`}
            />
            <Input value={h.key} onChange={(e) => onUpdateHeader(h.id, { key: e.target.value })} placeholder="Header" className="h-7 flex-1 font-mono text-xs" />
            <Input value={h.value} onChange={(e) => onUpdateHeader(h.id, { value: e.target.value })} placeholder="Value" className="h-7 flex-1 font-mono text-xs" />
            <Button variant="ghost" size="icon-sm" onClick={() => onHeaders(headers.filter((x) => x.id !== h.id))} title="Remove header">
              <X className="size-3" aria-hidden />
            </Button>
          </div>
        ))}
      </div>
      <Button variant="outline" size="sm" className="self-start gap-1 text-xs" onClick={() => onHeaders([...headers, newHeader()])}>
        <Plus className="size-3" aria-hidden />
        Add header
      </Button>
    </div>
  )
}

function AuthEditor({
  auth,
  onAuth,
  authScheme,
  onAuthScheme,
  allSchemes,
  schemeOptions,
}: {
  auth: AuthConfig
  onAuth: (a: AuthConfig) => void
  authScheme: string
  onAuthScheme: (name: string) => void
  allSchemes: ParsedSecurityScheme[]
  schemeOptions: ParsedSecurityScheme[]
}) {
  const options = schemeOptions.length > 0 ? schemeOptions : allSchemes
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-muted-foreground">Authentication</span>
      <select
        value={authScheme}
        onChange={(e) => onAuthScheme(e.target.value)}
        className="h-8 w-full rounded-lg border border-input bg-background/40 px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <option value="none">None</option>
        {options.map((s) => (
          <option key={s.name} value={s.name}>
            {s.name} ({s.type}
            {s.scheme ? ` · ${s.scheme}` : ""})
          </option>
        ))}
      </select>

      {auth.type === "bearer" || auth.type === "oauth2" ? (
        <Input value={auth.token} onChange={(e) => onAuth({ ...auth, token: e.target.value })} placeholder={auth.type === "oauth2" ? "OAuth access token" : "Bearer token"} className="font-mono text-xs" />
      ) : null}
      {auth.type === "basic" ? (
        <div className="flex gap-1.5">
          <Input value={auth.username} onChange={(e) => onAuth({ ...auth, username: e.target.value })} placeholder="Username" className="flex-1 font-mono text-xs" />
          <Input type="password" value={auth.password} onChange={(e) => onAuth({ ...auth, password: e.target.value })} placeholder="Password" className="flex-1 font-mono text-xs" />
        </div>
      ) : null}
      {auth.type === "apiKey" ? (
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-1.5">
            <Input value={auth.apiKeyName} onChange={(e) => onAuth({ ...auth, apiKeyName: e.target.value })} placeholder="API key header/query name" className="flex-1 font-mono text-xs" />
            <select
              value={auth.apiKeyIn}
              onChange={(e) => onAuth({ ...auth, apiKeyIn: e.target.value as "header" | "query" })}
              className="h-8 w-24 shrink-0 rounded-lg border border-input bg-background/40 px-2 text-xs text-foreground outline-none focus-visible:border-ring"
            >
              <option value="header">header</option>
              <option value="query">query</option>
            </select>
          </div>
          <Input value={auth.apiKeyValue} onChange={(e) => onAuth({ ...auth, apiKeyValue: e.target.value })} placeholder="API key value" className="font-mono text-xs" />
        </div>
      ) : null}
    </div>
  )
}

function RestBuilder({
  ep,
  baseUrl,
  onBaseUrl,
  pathParams,
  onPathParams,
  queryParams,
  onQueryParams,
  headers,
  onHeaders,
  onUpdateHeader,
  body,
  onBody,
  bodyError,
  onFillSample,
  auth,
  onAuth,
  authScheme,
  onAuthScheme,
  schemes,
  allSchemes,
}: {
  ep: ParsedEndpoint | null
  baseUrl: string
  onBaseUrl: (v: string) => void
  pathParams: Record<string, string>
  onPathParams: (v: Record<string, string>) => void
  queryParams: Record<string, string>
  onQueryParams: (v: Record<string, string>) => void
  headers: HeaderEntry[]
  onHeaders: (h: HeaderEntry[]) => void
  onUpdateHeader: (id: string, patch: Partial<HeaderEntry>) => void
  body: string
  onBody: (v: string) => void
  bodyError: string | null
  onFillSample: () => void
  auth: AuthConfig
  onAuth: (a: AuthConfig) => void
  authScheme: string
  onAuthScheme: (v: string) => void
  schemes: ParsedSecurityScheme[]
  allSchemes: ParsedSecurityScheme[]
}) {
  if (!ep) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
        <p className="text-sm font-medium text-foreground">No endpoint selected</p>
        <p className="text-xs text-muted-foreground">Pick an endpoint from the list to start testing.</p>
      </div>
    )
  }

  const previewUrl = Object.entries(pathParams).reduce(
    (acc, [k, v]) => acc.replace(new RegExp(`\\{${k}\\}`), encodeURIComponent(v || `{${k}}`)),
    ep.path,
  )

  return (
    <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
      <div>
        <p className="mb-1.5 text-xs font-medium text-muted-foreground">Endpoint</p>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-card/50 px-2.5 py-2">
          <span className="shrink-0 rounded bg-primary/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-primary">
            {ep.method.toUpperCase()}
          </span>
          <span className="truncate font-mono text-xs text-foreground">
            {baseUrl.replace(/\/$/, "")}
            {previewUrl}
          </span>
          {ep.requiresAuth && <span className="ml-auto shrink-0 rounded bg-node-auth/15 px-1.5 py-0.5 text-[10px] text-node-auth">auth</span>}
        </div>
        {ep.summary && <p className="mt-1 text-[11px] text-muted-foreground">{ep.summary}</p>}
      </div>

      <Field label="Base URL">
        <Input value={baseUrl} onChange={(e) => onBaseUrl(e.target.value)} className="font-mono text-xs" />
      </Field>

      {Object.keys(pathParams).length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Path parameters</span>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(pathParams).map(([key, value]) => (
              <div key={key} className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-node-external">{`{${key}}`}</span>
                <Input value={value} onChange={(e) => onPathParams({ ...pathParams, [key]: e.target.value })} className="h-7 w-40 font-mono text-xs" />
              </div>
            ))}
          </div>
        </div>
      )}

      {Object.keys(queryParams).length > 0 && (
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-medium text-muted-foreground">Query parameters</span>
          <div className="flex flex-wrap gap-1.5">
            {Object.entries(queryParams).map(([key, value]) => (
              <div key={key} className="flex items-center gap-1.5">
                <span className="font-mono text-[11px] text-node-schema">{key}</span>
                <Input value={value} onChange={(e) => onQueryParams({ ...queryParams, [key]: e.target.value })} className="h-7 w-40 font-mono text-xs" />
                <Button variant="ghost" size="icon-sm" onClick={() => { const next = { ...queryParams }; delete next[key]; onQueryParams(next) }} title="Remove query param">
                  <Trash2 className="size-3" aria-hidden />
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}

      <HeaderEditor headers={headers} onHeaders={onHeaders} onUpdateHeader={onUpdateHeader} />
      <AuthEditor auth={auth} onAuth={onAuth} authScheme={authScheme} onAuthScheme={onAuthScheme} allSchemes={allSchemes} schemeOptions={schemes} />

      {ep.method !== "get" && ep.method !== "head" && (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Body{ep.requestContentType ? ` · ${ep.requestContentType}` : ""}</span>
            <Button variant="ghost" size="xs" onClick={onFillSample} className="gap-1 text-[11px]">
              <Play className="size-3" aria-hidden />
              Fill sample from schema
            </Button>
          </div>
          <Textarea value={body} onChange={(e) => onBody(e.target.value)} placeholder='{"key": "value"}' className="min-h-48 resize-y font-mono text-xs" />
          {bodyError && (
            <p role="alert" className="flex items-start gap-1.5 rounded-lg border border-destructive/40 bg-destructive/10 px-2.5 py-2 text-xs text-destructive">
              {bodyError}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
