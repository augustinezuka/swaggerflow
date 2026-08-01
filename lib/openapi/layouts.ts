import dagre from "@dagrejs/dagre"
import type { Edge } from "@xyflow/react"
import type { SwaggerFlowNode } from "./graph"

export type LayoutMode =
  | "layered"
  | "tree"
  | "dependency"
  | "circular"
  | "grid"
  | "force"
  | "swimlane"
  | "domain"

export const LAYOUT_LABELS: Record<LayoutMode, string> = {
  layered: "Layered",
  tree: "Tree",
  dependency: "Dependency Graph",
  circular: "Circular",
  grid: "Grid",
  force: "Force Directed",
  swimlane: "Swimlane",
  domain: "Domain Driven",
}

const NODE_W = 280
const NODE_H = 96

function nodeSize(node: SwaggerFlowNode): { width: number; height: number } {
  return {
    width: node.width ?? node.measured?.width ?? NODE_W,
    height: node.height ?? node.measured?.height ?? NODE_H,
  }
}

function dagreLayout(
  nodes: SwaggerFlowNode[],
  edges: Edge[],
  direction: "LR" | "TB",
  opts?: { ranksep?: number; nodesep?: number },
): SwaggerFlowNode[] {
  const g = new dagre.graphlib.Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({
    rankdir: direction,
    ranksep: opts?.ranksep ?? 120,
    nodesep: opts?.nodesep ?? 48,
    edgesep: 24,
  })
  for (const node of nodes) {
    const { width, height } = nodeSize(node)
    g.setNode(node.id, { width, height })
  }
  const ids = new Set(nodes.map((n) => n.id))
  for (const edge of edges) {
    if (ids.has(edge.source) && ids.has(edge.target)) g.setEdge(edge.source, edge.target)
  }
  dagre.layout(g)
  return nodes.map((node) => {
    const pos = g.node(node.id)
    const { width, height } = nodeSize(node)
    return { ...node, position: { x: pos.x - width / 2, y: pos.y - height / 2 } }
  })
}

function circularLayout(nodes: SwaggerFlowNode[]): SwaggerFlowNode[] {
  const n = nodes.length
  if (n === 0) return nodes
  const radius = Math.max(300, (n * (NODE_W * 0.72)) / (2 * Math.PI))
  return nodes.map((node, i) => {
    const angle = (i / n) * Math.PI * 2 - Math.PI / 2
    return {
      ...node,
      position: { x: Math.cos(angle) * radius, y: Math.sin(angle) * radius },
    }
  })
}

function gridLayout(nodes: SwaggerFlowNode[]): SwaggerFlowNode[] {
  const cols = Math.max(1, Math.ceil(Math.sqrt(nodes.length * 1.4)))
  const gapX = NODE_W + 60
  const gapY = NODE_H + 80
  // group by kind for a tidier grid
  const sorted = [...nodes].sort((a, b) => a.data.kind.localeCompare(b.data.kind) || a.data.label.localeCompare(b.data.label))
  return sorted.map((node, i) => ({
    ...node,
    position: { x: (i % cols) * gapX, y: Math.floor(i / cols) * gapY },
  }))
}

function forceLayout(nodes: SwaggerFlowNode[], edges: Edge[]): SwaggerFlowNode[] {
  // Lightweight force simulation (no d3 dependency)
  const n = nodes.length
  if (n === 0) return nodes
  const idx = new Map(nodes.map((node, i) => [node.id, i]))
  const px = new Float64Array(n)
  const py = new Float64Array(n)
  const initial = circularLayout(nodes)
  initial.forEach((node, i) => {
    px[i] = node.position.x + (Math.random() - 0.5) * 50
    py[i] = node.position.y + (Math.random() - 0.5) * 50
  })
  const links: [number, number][] = []
  for (const e of edges) {
    const s = idx.get(e.source)
    const t = idx.get(e.target)
    if (s !== undefined && t !== undefined) links.push([s, t])
  }
  const iterations = Math.min(220, Math.max(80, 30000 / n))
  const repulse = 90000
  const springLen = 320
  for (let iter = 0; iter < iterations; iter++) {
    const fx = new Float64Array(n)
    const fy = new Float64Array(n)
    // repulsion (sampled for large graphs)
    const step = n > 300 ? 3 : 1
    for (let i = 0; i < n; i++) {
      for (let j = i + step; j < n; j += step) {
        let dx = px[i] - px[j]
        let dy = py[i] - py[j]
        let d2 = dx * dx + dy * dy
        if (d2 < 1) { dx = Math.random(); dy = Math.random(); d2 = 1 }
        const f = repulse / d2
        const d = Math.sqrt(d2)
        fx[i] += (dx / d) * f; fy[i] += (dy / d) * f
        fx[j] -= (dx / d) * f; fy[j] -= (dy / d) * f
      }
    }
    // springs
    for (const [s, t] of links) {
      const dx = px[t] - px[s]
      const dy = py[t] - py[s]
      const d = Math.max(1, Math.sqrt(dx * dx + dy * dy))
      const f = (d - springLen) * 0.02
      fx[s] += (dx / d) * f; fy[s] += (dy / d) * f
      fx[t] -= (dx / d) * f; fy[t] -= (dy / d) * f
    }
    const damp = 1 - iter / iterations
    for (let i = 0; i < n; i++) {
      px[i] += Math.max(-30, Math.min(30, fx[i])) * damp
      py[i] += Math.max(-30, Math.min(30, fy[i])) * damp
    }
  }
  return nodes.map((node, i) => ({ ...node, position: { x: px[idx.get(node.id)!], y: py[idx.get(node.id)!] } }))
}

const LANE_ORDER = ["auth", "endpoint", "schema", "database", "cache", "queue", "storage", "external"]

function swimlaneLayout(nodes: SwaggerFlowNode[]): SwaggerFlowNode[] {
  const lanes = new Map<string, SwaggerFlowNode[]>()
  for (const node of nodes) {
    const lane = node.data.kind
    if (!lanes.has(lane)) lanes.set(lane, [])
    lanes.get(lane)!.push(node)
  }
  const result: SwaggerFlowNode[] = []
  let x = 0
  for (const lane of LANE_ORDER) {
    const members = lanes.get(lane)
    if (!members || members.length === 0) continue
    members.sort((a, b) => a.data.label.localeCompare(b.data.label))
    members.forEach((node, i) => {
      result.push({ ...node, position: { x, y: i * (NODE_H + 56) } })
    })
    x += NODE_W + 140
  }
  return result
}

function domainLayout(nodes: SwaggerFlowNode[], edges: Edge[]): SwaggerFlowNode[] {
  // Cluster by primary tag (endpoints) / connected tag (schemas); others in shared cluster
  const clusters = new Map<string, SwaggerFlowNode[]>()
  const epTag = new Map<string, string>()
  for (const node of nodes) {
    if (node.data.kind === "endpoint") {
      const tag = node.data.tags?.[0] ?? "untagged"
      epTag.set(node.id, tag)
    }
  }
  const schemaTag = new Map<string, string>()
  for (const edge of edges) {
    const tag = epTag.get(edge.source)
    if (tag && edge.target.startsWith("sc:") && !schemaTag.has(edge.target)) {
      schemaTag.set(edge.target, tag)
    }
  }
  for (const node of nodes) {
    const cluster =
      node.data.kind === "endpoint" ? (epTag.get(node.id) ?? "untagged") :
      node.data.kind === "schema" ? (schemaTag.get(node.id) ?? "shared models") :
      "platform"
    if (!clusters.has(cluster)) clusters.set(cluster, [])
    clusters.get(cluster)!.push(node)
  }

  const clusterList = [...clusters.entries()]
  const clusterCols = Math.max(1, Math.ceil(Math.sqrt(clusterList.length)))
  const result: SwaggerFlowNode[] = []
  clusterList.forEach(([, members], ci) => {
    const cols = Math.max(1, Math.ceil(Math.sqrt(members.length)))
    const clusterW = cols * (NODE_W + 50) + 160
    const clusterH = Math.ceil(members.length / cols) * (NODE_H + 60) + 200
    const baseX = (ci % clusterCols) * clusterW
    const baseY = Math.floor(ci / clusterCols) * clusterH
    members.forEach((node, i) => {
      result.push({
        ...node,
        position: {
          x: baseX + (i % cols) * (NODE_W + 50),
          y: baseY + Math.floor(i / cols) * (NODE_H + 60),
        },
      })
    })
  })
  return result
}

export function applyLayout(mode: LayoutMode, nodes: SwaggerFlowNode[], edges: Edge[]): SwaggerFlowNode[] {
  switch (mode) {
    case "layered":
      return dagreLayout(nodes, edges, "LR")
    case "tree":
      return dagreLayout(nodes, edges, "TB", { ranksep: 100, nodesep: 36 })
    case "dependency": {
      const depEdges = edges.filter((e) => {
        const kind = (e.data as { kind?: string })?.kind
        return kind === "dependency" || kind === "auth" || kind === "request" || kind === "response"
      })
      return dagreLayout(nodes, depEdges, "LR", { ranksep: 160 })
    }
    case "circular":
      return circularLayout(nodes)
    case "grid":
      return gridLayout(nodes)
    case "force":
      return forceLayout(nodes, edges)
    case "swimlane":
      return swimlaneLayout(nodes)
    case "domain":
      return domainLayout(nodes, edges)
    default:
      return nodes
  }
}
