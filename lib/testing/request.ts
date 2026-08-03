import type { ParsedEndpoint, ParsedSecurityScheme } from "@/lib/openapi/types"

export interface HeaderEntry {
  id: string
  key: string
  value: string
  enabled: boolean
}

export type AuthType = "none" | "bearer" | "basic" | "apiKey" | "oauth2"

export interface AuthConfig {
  type: AuthType
  token: string
  username: string
  password: string
  apiKeyName: string
  apiKeyValue: string
  apiKeyIn: "header" | "query"
}

export const EMPTY_AUTH: AuthConfig = {
  type: "none",
  token: "",
  username: "",
  password: "",
  apiKeyName: "X-API-Key",
  apiKeyValue: "",
  apiKeyIn: "header",
}

export interface TesterRequest {
  method: string
  url: string
  headers: HeaderEntry[]
  body: string | null
}

export interface ResponseRecord {
  ok: boolean
  status: number
  statusText: string
  ms: number
  sizeBytes: number
  headers: { key: string; value: string }[]
  body: string
  contentType: string | null
  url: string
  method: string
  ts: number
}

let headerSeq = 0
export function newHeader(key = "", value = "", enabled = true): HeaderEntry {
  headerSeq += 1
  return { id: `h-${Date.now()}-${headerSeq}`, key, value, enabled }
}

export function headersToObject(headers: HeaderEntry[]): Record<string, string> {
  const out: Record<string, string> = {}
  for (const h of headers) {
    if (!h.enabled || !h.key.trim()) continue
    const existing = out[h.key] ?? ""
    out[h.key] = existing ? `${existing}, ${h.value}` : h.value
  }
  return out
}

export function headerNameForScheme(scheme: ParsedSecurityScheme): string {
  return scheme.headerName ?? scheme.name
}

export function applyAuth(headers: HeaderEntry[], auth: AuthConfig, schemes: ParsedSecurityScheme[]): HeaderEntry[] {
  if (auth.type === "none") return headers

  const applied = new Set<string>()
  const out = headers.map((h) => ({ ...h }))

  const upsert = (key: string, value: string) => {
    if (!key) return
    applied.add(key.toLowerCase())
    const existing = out.find((h) => h.key.toLowerCase() === key.toLowerCase())
    if (existing) {
      existing.value = value
      existing.enabled = true
    } else {
      out.push(newHeader(key, value))
    }
  }

  if (auth.type === "bearer" || auth.type === "oauth2") {
    upsert("Authorization", `Bearer ${auth.token.trim()}`)
  } else if (auth.type === "basic") {
    upsert("Authorization", `Basic ${btoa(`${auth.username}:${auth.password}`)}`)
  } else if (auth.type === "apiKey") {
    const scheme = schemes.find((s) => s.type === "apiKey")
    const name = auth.apiKeyName.trim() || (scheme ? headerNameForScheme(scheme) : "X-API-Key")
    const inQuery = auth.apiKeyIn === "query" || scheme?.in === "query"
    if (inQuery) {
      // handled by the caller via query params; drop header
      out.push(newHeader("__api_key_query__", name))
      return out
    }
    upsert(name, auth.apiKeyValue.trim())
  }

  return out.filter((h) => h.key !== "__api_key_query__")
}

export interface BuildRESTOptions {
  baseUrl: string
  pathParams: Record<string, string>
  queryParams: Record<string, string>
  headers: HeaderEntry[]
  body: string | null
  auth: AuthConfig
  schemes: ParsedSecurityScheme[]
}

export function buildRESTRequest(
  ep: ParsedEndpoint,
  opts: BuildRESTOptions,
): TesterRequest {
  let url = (opts.baseUrl.trim() || "").replace(/\/$/, "") + ep.path
  for (const [key, value] of Object.entries(opts.pathParams)) {
    url = url.replace(new RegExp(`\\{${escapeRegExp(key)}\\}`, "g"), encodeURIComponent(value))
  }
  const qs = new URLSearchParams()
  for (const [key, value] of Object.entries(opts.queryParams)) {
    if (value !== undefined && value !== "") qs.append(key, value)
  }
  const apiKeyScheme = opts.schemes.find((s) => s.type === "apiKey")
  if (opts.auth.type === "apiKey" && (apiKeyScheme?.in === "query" || opts.auth.apiKeyIn === "query")) {
    const name = opts.auth.apiKeyName.trim() || (apiKeyScheme ? headerNameForScheme(apiKeyScheme) : "X-API-Key")
    qs.append(name, opts.auth.apiKeyValue.trim())
  }
  const q = qs.toString()
  if (q) url += (url.includes("?") ? "&" : "?") + q

  let headers = applyAuth(opts.headers, opts.auth, opts.schemes)
  const hasBody = opts.body !== null && opts.body.trim() !== ""
  if (hasBody && !headers.some((h) => h.key.toLowerCase() === "content-type")) {
    headers = [...headers, newHeader("Content-Type", "application/json")]
  }
  if (!headers.some((h) => h.key.toLowerCase() === "accept")) {
    headers = [...headers, newHeader("Accept", "application/json")]
  }

  return { method: ep.method.toUpperCase(), url, headers, body: hasBody ? opts.body : null }
}

export function buildGraphQLRequest(
  url: string,
  query: string,
  variables: string,
  headers: HeaderEntry[],
): TesterRequest {
  let finalHeaders = headers
  if (!finalHeaders.some((h) => h.key.toLowerCase() === "content-type")) {
    finalHeaders = [...finalHeaders, newHeader("Content-Type", "application/json")]
  }
  if (!finalHeaders.some((h) => h.key.toLowerCase() === "accept")) {
    finalHeaders = [...finalHeaders, newHeader("Accept", "application/json")]
  }
  let parsed: unknown
  try {
    parsed = variables.trim() ? JSON.parse(variables) : undefined
  } catch {
    parsed = undefined
  }
  const body = JSON.stringify({ query, variables: parsed ?? undefined })
  return { method: "POST", url: url.trim(), headers: finalHeaders, body }
}

export async function sendRequest(request: TesterRequest): Promise<ResponseRecord> {
  const started = performance.now()
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 45000)
  let res: Response
  try {
    res = await fetch(request.url, {
      method: request.method,
      headers: headersToObject(request.headers),
      body: request.body ?? undefined,
      redirect: "manual",
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
  const ms = Math.round(performance.now() - started)
  const body = await res.text()

  const headerEntries: { key: string; value: string }[] = []
  res.headers.forEach((value, key) => headerEntries.push({ key, value }))

  return {
    ok: res.ok,
    status: res.status,
    statusText: res.statusText,
    ms,
    sizeBytes: new TextEncoder().encode(body).length,
    headers: headerEntries,
    body,
    contentType: res.headers.get("content-type"),
    url: res.url || request.url,
    method: request.method,
    ts: Date.now(),
  }
}

export function toCurl(request: TesterRequest): string {
  const parts = [`curl -X ${request.method.toUpperCase()} '${request.url}'`]
  for (const h of request.headers) {
    if (!h.enabled || !h.key.trim()) continue
    parts.push(`-H '${h.key}: ${h.value}'`)
  }
  if (request.body) {
    parts.push(`-d '${request.body.replace(/'/g, "'\\''")}'`)
  }
  return parts.join(" \\\n  ")
}

export function prettyBody(body: string): string {
  if (!body) return ""
  const trimmed = body.trim()
  if (!trimmed) return body
  try {
    return JSON.stringify(JSON.parse(trimmed), null, 2)
  } catch {
    return body
  }
}

export function statusColor(status: number): string {
  if (status >= 200 && status < 300) return "text-node-schema"
  if (status >= 300 && status < 400) return "text-node-external"
  if (status >= 400 && status < 500) return "text-node-cache"
  if (status >= 500) return "text-destructive"
  return "text-muted-foreground"
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}
