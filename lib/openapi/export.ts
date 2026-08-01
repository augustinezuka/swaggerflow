import type { Edge } from "@xyflow/react"
import type { SwaggerFlowNode } from "./graph"
import type { ParsedSpec } from "./types"

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9]/g, "_")
}

export function toMermaid(nodes: SwaggerFlowNode[], edges: Edge[]): string {
  const lines: string[] = ["flowchart LR"]
  for (const node of nodes) {
    const id = sanitizeId(node.id)
    const label = `${node.data.method ? node.data.method + " " : ""}${node.data.label}`.replace(/"/g, "'")
    if (node.data.kind === "endpoint") lines.push(`  ${id}["${label}"]`)
    else if (node.data.kind === "schema") lines.push(`  ${id}[("${label}")]`)
    else if (node.data.kind === "auth") lines.push(`  ${id}{{"${label}"}}`)
    else lines.push(`  ${id}[["${label}"]]`)
  }
  for (const edge of edges) {
    const kind = (edge.data as { kind?: string })?.kind ?? ""
    lines.push(`  ${sanitizeId(edge.source)} -->|${kind}| ${sanitizeId(edge.target)}`)
  }
  return lines.join("\n")
}

export function toGraphviz(nodes: SwaggerFlowNode[], edges: Edge[]): string {
  const lines: string[] = ["digraph SwaggerFlow {", "  rankdir=LR;", '  node [shape=box, style=rounded];']
  for (const node of nodes) {
    const label = `${node.data.method ? node.data.method + " " : ""}${node.data.label}`.replace(/"/g, "'")
    lines.push(`  "${sanitizeId(node.id)}" [label="${label}"];`)
  }
  for (const edge of edges) {
    const kind = (edge.data as { kind?: string })?.kind ?? ""
    lines.push(`  "${sanitizeId(edge.source)}" -> "${sanitizeId(edge.target)}" [label="${kind}"];`)
  }
  lines.push("}")
  return lines.join("\n")
}

export function toPlantUml(nodes: SwaggerFlowNode[], edges: Edge[]): string {
  const lines: string[] = ["@startuml", "left to right direction"]
  for (const node of nodes) {
    const id = sanitizeId(node.id)
    const label = `${node.data.method ? node.data.method + " " : ""}${node.data.label}`.replace(/"/g, "'")
    if (node.data.kind === "schema") lines.push(`entity "${label}" as ${id}`)
    else if (node.data.kind === "database") lines.push(`database "${label}" as ${id}`)
    else if (node.data.kind === "queue") lines.push(`queue "${label}" as ${id}`)
    else lines.push(`rectangle "${label}" as ${id}`)
  }
  for (const edge of edges) {
    const kind = (edge.data as { kind?: string })?.kind ?? ""
    lines.push(`${sanitizeId(edge.source)} --> ${sanitizeId(edge.target)} : ${kind}`)
  }
  lines.push("@enduml")
  return lines.join("\n")
}

export function toGraphJson(spec: ParsedSpec, nodes: SwaggerFlowNode[], edges: Edge[]): string {
  return JSON.stringify(
    {
      meta: { title: spec.info.title, version: spec.info.version, exportedAt: new Date().toISOString() },
      nodes: nodes.map((n) => ({ id: n.id, kind: n.data.kind, label: n.data.label, method: n.data.method, position: n.position })),
      edges: edges.map((e) => ({ id: e.id, source: e.source, target: e.target, kind: (e.data as { kind?: string })?.kind })),
    },
    null,
    2,
  )
}

export function downloadText(filename: string, content: string, mime = "text/plain"): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function downloadDataUrl(filename: string, dataUrl: string): void {
  const a = document.createElement("a")
  a.href = dataUrl
  a.download = filename
  a.click()
}
