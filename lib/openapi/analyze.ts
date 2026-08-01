import type {
  Analysis,
  ComplexityScores,
  DetectedFlow,
  InferredEntity,
  InferredInfra,
  ParsedEndpoint,
  ParsedSpec,
  Recommendation,
} from "./types"

// ---------- helpers ----------

function singularize(word: string): string {
  const w = word.toLowerCase()
  if (w.endsWith("ies")) return w.slice(0, -3) + "y"
  if (w.endsWith("ses")) return w.slice(0, -2)
  if (w.endsWith("s") && !w.endsWith("ss")) return w.slice(0, -1)
  return w
}

function titleCase(word: string): string {
  return word
    .split(/[-_\s]/)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(" ")
}

const NON_ENTITY_SEGMENTS = new Set([
  "api", "v1", "v2", "v3", "auth", "login", "logout", "register", "signup", "signin",
  "refresh", "token", "tokens", "me", "search", "health", "status", "ping", "metrics",
  "callback", "webhook", "webhooks", "verify", "reset", "forgot", "password", "batch",
  "bulk", "export", "import", "download", "upload", "count", "stats", "summary",
])

// ---------- entities ----------

export function inferEntities(spec: ParsedSpec): InferredEntity[] {
  const entities = new Map<string, InferredEntity>()

  const ensure = (name: string): InferredEntity => {
    const key = name.toLowerCase()
    if (!entities.has(key)) {
      entities.set(key, {
        name: titleCase(name),
        confidence: 0,
        sourceSchemas: [],
        sourceEndpoints: [],
        crud: { create: false, read: false, update: false, delete: false, list: false },
      })
    }
    return entities.get(key)!
  }

  // From path segments
  for (const ep of spec.endpoints) {
    const segments = ep.path.split("/").filter((s) => s && !s.startsWith("{"))
    // last non-param resource segment
    const resource = [...segments].reverse().find((s) => !NON_ENTITY_SEGMENTS.has(s.toLowerCase()))
    if (!resource) continue
    const entity = ensure(singularize(resource))
    entity.confidence += 15
    entity.sourceEndpoints.push(ep.id)
    const hasId = ep.path.includes("{")
    if (ep.method === "post" && !hasId) entity.crud.create = true
    if (ep.method === "get" && hasId) entity.crud.read = true
    if (ep.method === "get" && !hasId) entity.crud.list = true
    if (ep.method === "put" || ep.method === "patch") entity.crud.update = true
    if (ep.method === "delete") entity.crud.delete = true
  }

  // From schema names
  for (const schema of spec.schemas) {
    const base = schema.name
      .replace(/(Request|Response|Input|Output|Dto|DTO|Payload|Body|Create|Update|List|Result)$/g, "")
      .replace(/^(Create|Update|New|Get)/, "")
    if (!base || base.length < 3) continue
    const key = singularize(base).toLowerCase()
    if (NON_ENTITY_SEGMENTS.has(key)) continue
    const entity = ensure(singularize(base))
    entity.confidence += schema.name === base ? 25 : 10
    entity.sourceSchemas.push(schema.name)
    // id-like fields boost
    if (schema.properties.some((p) => /(^|_)id$/i.test(p.name))) entity.confidence += 10
  }

  return [...entities.values()]
    .map((e) => ({ ...e, confidence: Math.min(100, e.confidence) }))
    .filter((e) => e.confidence >= 20)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 16)
}

// ---------- infrastructure ----------

const INFRA_PATTERNS: { pattern: RegExp; name: string; kind: InferredInfra["kind"]; reason: string }[] = [
  { pattern: /redis|cache|ttl/i, name: "Redis / Cache", kind: "cache", reason: "Cache-related naming detected" },
  { pattern: /queue|rabbit|kafka|sqs|pubsub|event[-_ ]?bus|amqp/i, name: "Message Queue", kind: "queue", reason: "Queue/event naming detected" },
  { pattern: /s3|bucket|blob|storage|upload|file|attachment|media/i, name: "Object Storage", kind: "storage", reason: "File/blob handling detected" },
  { pattern: /stripe|payment|invoice|billing|charge|subscription/i, name: "Payment Provider", kind: "external", reason: "Payment operations detected" },
  { pattern: /email|smtp|sendgrid|mailgun|notification|sms|twilio|push/i, name: "Notification Service", kind: "external", reason: "Notification operations detected" },
  { pattern: /oauth|sso|okta|auth0|cognito|identity/i, name: "Identity Provider", kind: "external", reason: "External identity naming detected" },
  { pattern: /webhook|callback/i, name: "Webhook Consumers", kind: "external", reason: "Webhook endpoints detected" },
  { pattern: /search|elastic|algolia|index/i, name: "Search Engine", kind: "external", reason: "Search operations detected" },
]

export function inferInfrastructure(spec: ParsedSpec): InferredInfra[] {
  const corpus = [
    ...spec.endpoints.map((e) => `${e.path} ${e.summary ?? ""} ${e.description ?? ""} ${e.tags.join(" ")}`),
    ...spec.schemas.map((s) => `${s.name} ${s.description ?? ""} ${s.properties.map((p) => p.name).join(" ")}`),
  ].join("\n")

  const found: InferredInfra[] = []

  // A relational database is implied by any persistent entities with ids
  const hasIds = spec.schemas.some((s) => s.properties.some((p) => /(^|_)id$/i.test(p.name)))
  const hasCrud = spec.endpoints.some((e) => ["post", "put", "patch", "delete"].includes(e.method))
  if (hasIds || hasCrud) {
    found.push({
      name: "Relational Database (PostgreSQL)",
      kind: "database",
      reason: "Persistent entities with identifiers and CRUD operations imply a relational store",
      confidence: hasIds && hasCrud ? 90 : 65,
    })
  }

  for (const { pattern, name, kind, reason } of INFRA_PATTERNS) {
    const matches = corpus.match(new RegExp(pattern.source, "gi"))
    if (matches && matches.length > 0) {
      found.push({ name, kind, reason, confidence: Math.min(95, 40 + matches.length * 8) })
    }
  }

  if (spec.securitySchemes.some((s) => s.type === "oauth2")) {
    if (!found.some((f) => f.name === "Identity Provider")) {
      found.push({ name: "OAuth2 Authorization Server", kind: "external", reason: "OAuth2 security scheme configured", confidence: 85 })
    }
  }

  return found.sort((a, b) => b.confidence - a.confidence)
}

// ---------- scores ----------

export function computeScores(spec: ParsedSpec): ComplexityScores {
  const eps = spec.endpoints
  const n = eps.length || 1

  const documented = eps.filter((e) => e.summary || e.description).length
  const documentationQuality = Math.round((documented / n) * 100)

  const secured = eps.filter((e) => e.requiresAuth).length
  const securityCoverage = spec.securitySchemes.length === 0 ? 0 : Math.round((secured / n) * 100)

  // schema reuse: schemas used by >1 endpoint or referenced by other schemas
  const reused = spec.schemas.filter(
    (s) => new Set(s.usedByEndpoints).size > 1 || s.usedBySchemas.length > 0,
  ).length
  const schemaReuse = spec.schemas.length === 0 ? 0 : Math.round((reused / spec.schemas.length) * 100)

  // consistency: plural resources, kebab/snake uniformity, response schemas present
  let consistencyPoints = 0
  const withResponses = eps.filter((e) => e.responseSchemaRefs.length > 0 || e.responses.length > 0).length
  consistencyPoints += (withResponses / n) * 40
  const withTags = eps.filter((e) => e.tags.length > 0).length
  consistencyPoints += (withTags / n) * 30
  const withOpIds = eps.filter((e) => e.operationId).length
  consistencyPoints += (withOpIds / n) * 30
  const endpointConsistency = Math.round(consistencyPoints)

  // complexity: log-scaled size + relation density
  const size = eps.length + spec.schemas.length
  const apiComplexity = Math.min(100, Math.round(Math.log2(size + 1) * 14 + spec.relations.length / (size || 1) * 10))

  const architectureScore = Math.round(
    documentationQuality * 0.25 + securityCoverage * 0.25 + schemaReuse * 0.2 + endpointConsistency * 0.3,
  )

  return { architectureScore, documentationQuality, endpointConsistency, schemaReuse, securityCoverage, apiComplexity }
}

// ---------- recommendations ----------

export function detectRecommendations(spec: ParsedSpec): Recommendation[] {
  const recs: Recommendation[] = []
  const eps = spec.endpoints

  // Missing pagination on list endpoints
  const listEndpoints = eps.filter((e) => e.method === "get" && !e.path.includes("{"))
  const unpaginated = listEndpoints.filter((e) => !e.hasPagination)
  if (unpaginated.length > 0 && listEndpoints.length > 0) {
    recs.push({
      severity: "warning",
      title: "Missing pagination",
      detail: `${unpaginated.length} list endpoint${unpaginated.length > 1 ? "s" : ""} without pagination parameters (page, limit, cursor). Large collections may cause performance issues.`,
      targets: unpaginated.map((e) => e.id).slice(0, 8),
    })
  }

  // Missing authentication
  if (spec.securitySchemes.length === 0) {
    recs.push({
      severity: "critical",
      title: "No authentication defined",
      detail: "The specification declares no security schemes. All endpoints appear to be public.",
      targets: [],
    })
  } else {
    const unprotectedMutations = eps.filter(
      (e) => !e.requiresAuth && ["post", "put", "patch", "delete"].includes(e.method) &&
        !/login|register|signup|signin|token|refresh|forgot|reset|webhook/i.test(e.path),
    )
    if (unprotectedMutations.length > 0) {
      recs.push({
        severity: "critical",
        title: "Unprotected write endpoints",
        detail: `${unprotectedMutations.length} mutation endpoint${unprotectedMutations.length > 1 ? "s" : ""} (POST/PUT/PATCH/DELETE) without authentication requirements.`,
        targets: unprotectedMutations.map((e) => e.id).slice(0, 8),
      })
    }
  }

  // Missing error responses
  const noErrors = eps.filter((e) => e.errorResponses.length === 0)
  if (noErrors.length > eps.length * 0.4 && eps.length > 0) {
    recs.push({
      severity: "warning",
      title: "Missing error documentation",
      detail: `${noErrors.length} of ${eps.length} endpoints document no 4xx/5xx responses. Clients cannot anticipate failure modes.`,
      targets: noErrors.map((e) => e.id).slice(0, 8),
    })
  }

  // Unused schemas
  const unused = spec.schemas.filter((s) => s.usedByEndpoints.length === 0 && s.usedBySchemas.length === 0)
  if (unused.length > 0) {
    recs.push({
      severity: "info",
      title: "Unused schemas",
      detail: `${unused.length} schema${unused.length > 1 ? "s are" : " is"} never referenced by any endpoint or other schema: ${unused.slice(0, 5).map((s) => s.name).join(", ")}${unused.length > 5 ? "…" : ""}`,
      targets: unused.map((s) => s.id).slice(0, 8),
    })
  }

  // Circular references
  const cycles = findSchemaCycles(spec)
  if (cycles.length > 0) {
    recs.push({
      severity: "info",
      title: "Circular schema references",
      detail: `Detected ${cycles.length} circular reference chain${cycles.length > 1 ? "s" : ""}: ${cycles.slice(0, 3).map((c) => c.join(" → ")).join("; ")}`,
      targets: cycles.flat().map((n) => `sc:${n}`).slice(0, 8),
    })
  }

  // Duplicate endpoints (same method + normalized path)
  const normalized = new Map<string, ParsedEndpoint[]>()
  for (const ep of eps) {
    const key = `${ep.method} ${ep.path.replace(/\{[^}]+\}/g, "{}").toLowerCase()}`
    if (!normalized.has(key)) normalized.set(key, [])
    normalized.get(key)!.push(ep)
  }
  const dupes = [...normalized.values()].filter((g) => g.length > 1)
  if (dupes.length > 0) {
    recs.push({
      severity: "warning",
      title: "Potentially duplicate endpoints",
      detail: `${dupes.length} group${dupes.length > 1 ? "s" : ""} of endpoints share the same method and path shape.`,
      targets: dupes.flat().map((e) => e.id).slice(0, 8),
    })
  }

  // REST anti-patterns: verbs in paths
  const verbPaths = eps.filter((e) =>
    /\/(get|create|update|delete|fetch|add|remove|set)[A-Z_-]?/i.test(e.path) &&
    !/\/(reset|refresh|verify)/i.test(e.path),
  )
  if (verbPaths.length > 0) {
    recs.push({
      severity: "info",
      title: "REST anti-pattern: verbs in paths",
      detail: `${verbPaths.length} endpoint${verbPaths.length > 1 ? "s use" : " uses"} verbs in URL paths instead of HTTP methods (e.g. ${verbPaths[0].path}).`,
      targets: verbPaths.map((e) => e.id).slice(0, 8),
    })
  }

  // Missing request validation (no required fields on request schemas)
  const looseRequests = eps.filter((e) => {
    if (!e.requestSchemaRef) return false
    const schema = spec.schemas.find((s) => s.name === e.requestSchemaRef)
    return schema && schema.properties.length > 0 && schema.requiredFields.length === 0
  })
  if (looseRequests.length > 0) {
    recs.push({
      severity: "info",
      title: "Loose request validation",
      detail: `${looseRequests.length} endpoint${looseRequests.length > 1 ? "s accept" : " accepts"} request bodies with no required fields declared.`,
      targets: looseRequests.map((e) => e.id).slice(0, 8),
    })
  }

  // Deprecated endpoints
  const deprecated = eps.filter((e) => e.deprecated)
  if (deprecated.length > 0) {
    recs.push({
      severity: "info",
      title: "Deprecated endpoints",
      detail: `${deprecated.length} endpoint${deprecated.length > 1 ? "s are" : " is"} marked deprecated and should be scheduled for removal.`,
      targets: deprecated.map((e) => e.id).slice(0, 8),
    })
  }

  const order = { critical: 0, warning: 1, info: 2 }
  return recs.sort((a, b) => order[a.severity] - order[b.severity])
}

function findSchemaCycles(spec: ParsedSpec): string[][] {
  const graph = new Map<string, string[]>()
  const names = new Set(spec.schemas.map((s) => s.name))
  for (const s of spec.schemas) graph.set(s.name, s.refs.filter((r) => names.has(r)))

  const cycles: string[][] = []
  const seen = new Set<string>()

  for (const start of graph.keys()) {
    if (seen.has(start)) continue
    const stack: { node: string; path: string[] }[] = [{ node: start, path: [start] }]
    const visiting = new Set<string>()
    while (stack.length > 0 && cycles.length < 10) {
      const { node, path } = stack.pop()!
      visiting.add(node)
      for (const next of graph.get(node) ?? []) {
        const idx = path.indexOf(next)
        if (idx >= 0) {
          cycles.push([...path.slice(idx), next])
        } else if (!visiting.has(next)) {
          stack.push({ node: next, path: [...path, next] })
        }
      }
      seen.add(node)
    }
  }
  // dedupe by cycle set
  const unique = new Map<string, string[]>()
  for (const c of cycles) {
    const key = [...new Set(c)].sort().join(",")
    if (!unique.has(key)) unique.set(key, c)
  }
  return [...unique.values()]
}

// ---------- flows ----------

const FLOW_DEFS: { id: string; name: string; description: string; match: RegExp }[] = [
  { id: "auth", name: "Authentication Flow", description: "Login, registration, token lifecycle and identity operations.", match: /login|logout|register|signup|signin|token|refresh|auth|password|verify|session|me$/i },
  { id: "payment", name: "Payment Flow", description: "Billing, checkout, invoices, subscriptions and charges.", match: /payment|invoice|billing|charge|subscription|checkout|refund|plan/i },
  { id: "upload", name: "File Upload Flow", description: "File, media and attachment handling.", match: /upload|file|attachment|media|image|document|avatar/i },
  { id: "notification", name: "Notification Flow", description: "Email, SMS, push and in-app notification delivery.", match: /notification|email|sms|push|alert|message/i },
  { id: "admin", name: "Admin Flow", description: "Administrative and management operations.", match: /admin|manage|role|permission|moderat/i },
  { id: "reporting", name: "Reporting Flow", description: "Analytics, statistics, exports and reporting.", match: /report|analytic|stat|export|metric|dashboard|summary/i },
  { id: "webhook", name: "Webhook Flow", description: "Inbound and outbound webhook integration points.", match: /webhook|callback|event/i },
]

export function detectFlows(spec: ParsedSpec): DetectedFlow[] {
  const flows: DetectedFlow[] = []

  for (const def of FLOW_DEFS) {
    const eps = spec.endpoints.filter((e) =>
      def.match.test(`${e.path} ${e.summary ?? ""} ${e.tags.join(" ")}`),
    )
    if (eps.length < 2) continue

    // order: POST creates first, then GET, then mutations
    const rank = (e: ParsedEndpoint) =>
      e.method === "post" ? 0 : e.method === "get" ? 1 : e.method === "put" || e.method === "patch" ? 2 : 3
    const ordered = [...eps].sort((a, b) => rank(a) - rank(b) || a.path.length - b.path.length)

    const steps: DetectedFlow["steps"] = []
    for (let i = 0; i < ordered.length - 1; i++) {
      steps.push({ from: ordered[i].id, to: ordered[i + 1].id, label: "then" })
    }

    // include related schemas
    const schemaIds = new Set<string>()
    for (const e of eps) {
      if (e.requestSchemaRef) schemaIds.add(`sc:${e.requestSchemaRef}`)
      for (const r of e.responseSchemaRefs) schemaIds.add(`sc:${r}`)
    }

    flows.push({
      id: def.id,
      name: def.name,
      description: def.description,
      nodeIds: [...eps.map((e) => e.id), ...schemaIds],
      steps,
    })
  }

  // CRUD flows per entity with full CRUD
  const entities = inferEntities(spec)
  for (const entity of entities.slice(0, 5)) {
    const { crud } = entity
    const ops = [crud.create, crud.read, crud.update, crud.delete, crud.list].filter(Boolean).length
    if (ops >= 3 && entity.sourceEndpoints.length >= 3) {
      const eps = entity.sourceEndpoints
      const steps: DetectedFlow["steps"] = []
      for (let i = 0; i < eps.length - 1; i++) steps.push({ from: eps[i], to: eps[i + 1], label: "then" })
      flows.push({
        id: `crud-${entity.name.toLowerCase()}`,
        name: `${entity.name} CRUD Flow`,
        description: `Full lifecycle operations for the ${entity.name} entity.`,
        nodeIds: [...eps, ...entity.sourceSchemas.map((s) => `sc:${s}`)],
        steps,
      })
    }
  }

  return flows
}

// ---------- summary ----------

const DOMAIN_HINTS: { match: RegExp; domain: string }[] = [
  { match: /pet|animal|veterinar/i, domain: "Pet Store / Animal Services" },
  { match: /order|cart|checkout|product|inventory|shipping/i, domain: "E-Commerce" },
  { match: /task|project|sprint|board|issue|ticket/i, domain: "Project Management" },
  { match: /patient|clinic|appointment|doctor|medical/i, domain: "Healthcare" },
  { match: /account|transaction|transfer|balance|loan|bank/i, domain: "Financial Services" },
  { match: /course|lesson|student|enrollment|quiz/i, domain: "Education / LMS" },
  { match: /booking|reservation|hotel|flight|room/i, domain: "Travel & Booking" },
  { match: /post|comment|like|follow|feed|friend/i, domain: "Social Platform" },
  { match: /article|blog|content|page|cms|publish/i, domain: "Content Management" },
  { match: /device|sensor|telemetry|iot/i, domain: "IoT Platform" },
]

export function generateBusinessSummary(spec: ParsedSpec, entities: InferredEntity[]): { summary: string; domain: string; workflows: string[] } {
  const corpus = `${spec.info.title} ${spec.info.description ?? ""} ${spec.endpoints.map((e) => e.path).join(" ")} ${spec.schemas.map((s) => s.name).join(" ")}`
  const domain = DOMAIN_HINTS.find((d) => d.match.test(corpus))?.domain ?? "General Platform / SaaS"

  const topEntities = entities.slice(0, 5).map((e) => e.name)
  const authed = spec.endpoints.filter((e) => e.requiresAuth).length
  const hasAuth = spec.securitySchemes.length > 0

  const parts: string[] = []
  parts.push(
    `${spec.info.title} appears to be a ${domain.toLowerCase()} backend exposing ${spec.endpoints.length} endpoints across ${spec.tags.length || 1} functional area${spec.tags.length !== 1 ? "s" : ""}.`,
  )
  if (topEntities.length > 0) {
    parts.push(`Its core business entities are ${topEntities.join(", ")}, modeled through ${spec.schemas.length} schemas.`)
  }
  if (hasAuth) {
    const types = [...new Set(spec.securitySchemes.map((s) => s.scheme === "bearer" ? "JWT bearer tokens" : s.type === "oauth2" ? "OAuth2" : s.type === "apiKey" ? "API keys" : s.type))]
    parts.push(`Access control uses ${types.join(" and ")}, protecting ${authed} of ${spec.endpoints.length} endpoints.`)
  } else {
    parts.push("No authentication layer is declared, suggesting an internal or public read-oriented API.")
  }

  const workflows: string[] = []
  const flows = detectFlows(spec)
  for (const f of flows.slice(0, 6)) workflows.push(f.name)

  return { summary: parts.join(" "), domain, workflows }
}

// ---------- main ----------

export function analyzeSpec(spec: ParsedSpec): Analysis {
  const entities = inferEntities(spec)
  const infrastructure = inferInfrastructure(spec)
  const scores = computeScores(spec)
  const recommendations = detectRecommendations(spec)
  const flows = detectFlows(spec)
  const { summary, domain, workflows } = generateBusinessSummary(spec, entities)

  const authSummary = spec.securitySchemes.map((s) => {
    const kind =
      s.type === "oauth2" ? `OAuth2 (${s.flows?.join(", ") ?? "flows unspecified"})` :
      s.scheme === "bearer" ? `Bearer token${s.bearerFormat ? ` (${s.bearerFormat})` : ""}` :
      s.type === "apiKey" ? `API key in ${s.in ?? "header"}` :
      s.type === "http" ? `HTTP ${s.scheme ?? "auth"}` : s.type
    return `${s.name}: ${kind} — secures ${new Set(s.usedByEndpoints).size} endpoints`
  })

  return { businessSummary: summary, domain, entities, infrastructure, scores, recommendations, flows, authSummary, workflows }
}

// ---------- per-node explanation ----------

export function explainNode(nodeId: string, spec: ParsedSpec, analysis: Analysis): string[] {
  if (nodeId.startsWith("ep:")) {
    const ep = spec.endpoints.find((e) => e.id === nodeId)
    if (!ep) return ["Endpoint not found."]
    const lines: string[] = []
    const resource = ep.path.split("/").filter((s) => s && !s.startsWith("{")).pop() ?? "resource"
    const action =
      ep.method === "get" ? (ep.path.includes("{") ? "retrieves a single" : "lists") :
      ep.method === "post" ? "creates or triggers" :
      ep.method === "put" ? "replaces" :
      ep.method === "patch" ? "partially updates" :
      ep.method === "delete" ? "deletes" : "operates on"
    lines.push(`This endpoint ${action} ${resource} resources. ${ep.summary ?? ""}`.trim())
    if (ep.requiresAuth) {
      lines.push(`It requires authentication via ${ep.securitySchemes.join(", ")} — clients must obtain credentials first, typically from a login or token endpoint.`)
    } else {
      lines.push("It is publicly accessible with no declared authentication.")
    }
    if (ep.requestSchemaRef) lines.push(`It consumes a ${ep.requestSchemaRef} payload, so the frontend will build a form or mutation around that shape.`)
    if (ep.responseSchemaRefs.length > 0) lines.push(`It returns ${ep.responseSchemaRefs.join(", ")}, which downstream UI components and dependent endpoints consume.`)
    const deps = spec.relations.filter((r) => r.kind === "dependency" && (r.source === nodeId || r.target === nodeId))
    if (deps.length > 0) lines.push(`It participates in ${deps.length} inferred dependency relationship${deps.length > 1 ? "s" : ""} with sibling endpoints in the same resource lifecycle.`)
    if (["post", "put", "patch", "delete"].includes(ep.method)) {
      lines.push("On the backend this likely maps to a service-layer write with a database transaction against the implied persistence layer.")
    } else {
      lines.push(`On the backend this likely maps to a read query${ep.hasPagination ? " with pagination" : ""}, possibly cached for hot paths.`)
    }
    return lines
  }
  if (nodeId.startsWith("sc:")) {
    const schema = spec.schemas.find((s) => s.id === nodeId)
    if (!schema) return ["Schema not found."]
    const lines: string[] = []
    lines.push(`${schema.name} models ${schema.properties.length} field${schema.properties.length !== 1 ? "s" : ""}${schema.requiredFields.length > 0 ? `, ${schema.requiredFields.length} required` : ""}. ${schema.description ?? ""}`.trim())
    const uses = new Set(schema.usedByEndpoints).size
    if (uses > 0) lines.push(`It is used by ${uses} endpoint${uses > 1 ? "s" : ""}, making it ${uses > 2 ? "a heavily shared contract — changes here ripple widely" : "a targeted contract"}.`)
    if (schema.usedBySchemas.length > 0) lines.push(`It is composed into ${schema.usedBySchemas.join(", ")}.`)
    if (schema.refs.length > 0) lines.push(`It references ${schema.refs.join(", ")}, forming part of the entity relationship graph.`)
    const isEntity = analysis.entities.some((e) => e.sourceSchemas.includes(schema.name))
    if (isEntity) lines.push("It corresponds to a core business entity and almost certainly maps to a database table or collection.")
    return lines
  }
  if (nodeId.startsWith("auth:")) {
    const scheme = spec.securitySchemes.find((s) => s.id === nodeId)
    if (!scheme) return ["Security scheme not found."]
    return [
      `${scheme.name} is a ${scheme.type}${scheme.scheme ? ` (${scheme.scheme})` : ""} security scheme securing ${new Set(scheme.usedByEndpoints).size} endpoints.`,
      scheme.type === "oauth2"
        ? "Clients authenticate against an authorization server and present access tokens; the backend validates them on each request."
        : scheme.scheme === "bearer"
          ? "Clients obtain a token (typically from a login endpoint) and send it in the Authorization header; the backend verifies the signature and claims."
          : "Clients present the credential on each request; the backend validates it against stored keys or sessions.",
    ]
  }
  return ["This inferred infrastructure node represents a backing service implied by naming patterns in the specification."]
}
