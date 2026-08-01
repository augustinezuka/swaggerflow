import type { Edge, Node } from "@xyflow/react"
import type { Analysis, ParsedSpec, RelationKind } from "./types"

export type NodeKind = "endpoint" | "schema" | "auth" | "database" | "cache" | "queue" | "external" | "storage"

export interface FlowNodeData {
  kind: NodeKind
  label: string
  sublabel?: string
  refId: string // id into ParsedSpec (ep:, sc:, auth:) or infra:
  method?: string
  requiresAuth?: boolean
  deprecated?: boolean
  tags?: string[]
  badges?: string[]
  detail?: string
  [key: string]: unknown
}

export type SwaggerFlowNode = Node<FlowNodeData>

export const EDGE_COLORS: Record<RelationKind, string> = {
  request: "#3b82f6",
  response: "#3b82f6",
  auth: "#8b5cf6",
  "schema-ref": "#10b981",
  dependency: "#3b82f6",
  database: "#f97316",
  error: "#ef4444",
  external: "#eab308",
  cache: "#06b6d4",
  queue: "#ec4899",
}

const INFRA_NODE_KIND: Record<string, NodeKind> = {
  database: "database",
  cache: "cache",
  queue: "queue",
  storage: "storage",
  external: "external",
  other: "external",
}

export function buildGraph(spec: ParsedSpec, analysis: Analysis): { nodes: SwaggerFlowNode[]; edges: Edge[] } {
  const nodes: SwaggerFlowNode[] = []
  const edges: Edge[] = []

  for (const ep of spec.endpoints) {
    nodes.push({
      id: ep.id,
      type: "endpoint",
      position: { x: 0, y: 0 },
      data: {
        kind: "endpoint",
        label: ep.path,
        sublabel: ep.summary,
        refId: ep.id,
        method: ep.method.toUpperCase(),
        requiresAuth: ep.requiresAuth,
        deprecated: ep.deprecated,
        tags: ep.tags,
        badges: [
          ...(ep.requiresAuth ? ["protected"] : ["public"]),
          ...(ep.deprecated ? ["deprecated"] : []),
          ...(ep.hasPagination ? ["paginated"] : []),
        ],
      },
    })
  }

  for (const schema of spec.schemas) {
    const isEntity = analysis.entities.some((e) => e.sourceSchemas.includes(schema.name))
    nodes.push({
      id: schema.id,
      type: "schema",
      position: { x: 0, y: 0 },
      data: {
        kind: "schema",
        label: schema.name,
        sublabel: `${schema.properties.length} fields`,
        refId: schema.id,
        badges: [
          ...(isEntity ? ["entity"] : []),
          ...(schema.composition ? [schema.composition] : []),
          ...(schema.enumValues ? ["enum"] : []),
        ],
      },
    })
  }

  for (const scheme of spec.securitySchemes) {
    nodes.push({
      id: scheme.id,
      type: "auth",
      position: { x: 0, y: 0 },
      data: {
        kind: "auth",
        label: scheme.name,
        sublabel: scheme.scheme === "bearer" ? `Bearer ${scheme.bearerFormat ?? "token"}` : scheme.type,
        refId: scheme.id,
        badges: [scheme.type],
      },
    })
  }

  // Infra nodes
  for (const infra of analysis.infrastructure) {
    const id = `infra:${infra.name}`
    nodes.push({
      id,
      type: "infra",
      position: { x: 0, y: 0 },
      data: {
        kind: INFRA_NODE_KIND[infra.kind] ?? "external",
        label: infra.name,
        sublabel: `${infra.confidence}% confidence`,
        refId: id,
        detail: infra.reason,
        badges: ["inferred"],
      },
    })
  }

  for (const rel of spec.relations) {
    edges.push(makeEdge(rel.id, rel.source, rel.target, rel.kind, rel.label))
  }

  // Connect database infra to entity schemas
  const db = analysis.infrastructure.find((i) => i.kind === "database")
  if (db) {
    for (const entity of analysis.entities.slice(0, 10)) {
      for (const schemaName of entity.sourceSchemas.slice(0, 1)) {
        const target = `sc:${schemaName}`
        if (nodes.some((n) => n.id === target)) {
          edges.push(makeEdge(`db|${schemaName}`, `infra:${db.name}`, target, "database", "persists"))
        }
      }
    }
  }

  // Connect other infra to matching endpoints (best match only)
  for (const infra of analysis.infrastructure) {
    if (infra.kind === "database") continue
    const id = `infra:${infra.name}`
    const kindEdge: RelationKind =
      infra.kind === "cache" ? "cache" : infra.kind === "queue" ? "queue" : "external"
    const pattern = new RegExp(
      infra.kind === "cache" ? "cache|redis" :
      infra.kind === "queue" ? "queue|event|job" :
      infra.kind === "storage" ? "upload|file|attachment|media|image|avatar|document" :
      infra.name.includes("Payment") ? "payment|invoice|billing|charge|subscription|checkout" :
      infra.name.includes("Notification") ? "notification|email|sms|push" :
      infra.name.includes("Webhook") ? "webhook|callback" :
      infra.name.includes("Search") ? "search" :
      infra.name.includes("Identity") || infra.name.includes("OAuth") ? "oauth|sso|login" : "$^",
      "i",
    )
    const matches = spec.endpoints.filter((e) => pattern.test(`${e.path} ${e.summary ?? ""}`)).slice(0, 4)
    for (const ep of matches) {
      edges.push(makeEdge(`${kindEdge}|${infra.name}|${ep.id}`, ep.id, id, kindEdge, infra.kind))
    }
  }

  return { nodes, edges: dedupeEdges(edges) }
}

function makeEdge(id: string, source: string, target: string, kind: RelationKind, label?: string): Edge {
  const color = EDGE_COLORS[kind]
  const dashed = kind === "dependency" || kind === "external" || kind === "cache" || kind === "queue"
  const animated = kind === "auth" || kind === "dependency"
  return {
    id,
    source,
    target,
    type: "default",
    animated,
    label: undefined,
    data: { kind, relLabel: label },
    style: {
      stroke: color,
      strokeWidth: 1.5,
      strokeDasharray: dashed ? "6 4" : undefined,
      opacity: 0.55,
    },
  }
}

function dedupeEdges(edges: Edge[]): Edge[] {
  const seen = new Set<string>()
  return edges.filter((e) => {
    const key = `${e.source}|${e.target}|${(e.data as { kind?: string })?.kind}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
