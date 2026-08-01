"use client"

import { memo } from "react"
import { Handle, Position, type NodeProps } from "@xyflow/react"
import {
  Box,
  Cloud,
  Database,
  HardDrive,
  KeyRound,
  ListOrdered,
  Zap,
} from "lucide-react"
import type { FlowNodeData, NodeKind } from "@/lib/openapi/graph"
import { cn } from "@/lib/utils"

const METHOD_STYLES: Record<string, string> = {
  GET: "bg-node-endpoint/15 text-node-endpoint",
  POST: "bg-node-schema/15 text-node-schema",
  PUT: "bg-node-database/15 text-node-database",
  PATCH: "bg-node-external/15 text-node-external",
  DELETE: "bg-node-error/15 text-node-error",
}

const KIND_GLOW: Record<NodeKind, string> = {
  endpoint: "var(--node-endpoint)",
  schema: "var(--node-schema)",
  auth: "var(--node-auth)",
  database: "var(--node-database)",
  cache: "var(--node-cache)",
  queue: "var(--node-queue)",
  storage: "var(--node-external)",
  external: "var(--node-external)",
}

function NodeCard({
  data,
  accent,
  children,
}: {
  data: FlowNodeData
  accent: string
  children: React.ReactNode
}) {
  return (
    <div
      className="sf-node-card w-64 rounded-lg border border-border bg-card/90 backdrop-blur"
      style={{ "--sf-glow": KIND_GLOW[data.kind], borderLeft: `3px solid ${accent}` } as React.CSSProperties}
    >
      <Handle type="target" position={Position.Left} style={{ background: accent }} />
      <div className="px-3 py-2.5">{children}</div>
      {data.badges && data.badges.length > 0 && (
        <div className="flex flex-wrap gap-1 border-t border-border/60 px-3 py-1.5">
          {data.badges.map((b) => (
            <span
              key={b}
              className={cn(
                "rounded px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide",
                b === "protected" && "bg-node-auth/15 text-node-auth",
                b === "public" && "bg-muted text-muted-foreground",
                b === "deprecated" && "bg-node-error/15 text-node-error",
                b === "entity" && "bg-node-database/15 text-node-database",
                b === "inferred" && "bg-node-external/15 text-node-external",
                !["protected", "public", "deprecated", "entity", "inferred"].includes(b) &&
                  "bg-secondary text-secondary-foreground",
              )}
            >
              {b}
            </span>
          ))}
        </div>
      )}
      <Handle type="source" position={Position.Right} style={{ background: accent }} />
    </div>
  )
}

const EndpointNode = memo(function EndpointNode({ data }: NodeProps) {
  const d = data as FlowNodeData
  return (
    <NodeCard data={d} accent="var(--node-endpoint)">
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "rounded px-1.5 py-0.5 text-[10px] font-bold",
            METHOD_STYLES[d.method ?? ""] ?? "bg-muted text-muted-foreground",
          )}
        >
          {d.method}
        </span>
        <span className="truncate font-mono text-xs text-foreground">{d.label}</span>
      </div>
      {d.sublabel && <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-muted-foreground">{d.sublabel}</p>}
    </NodeCard>
  )
})

const SchemaNode = memo(function SchemaNode({ data }: NodeProps) {
  const d = data as FlowNodeData
  return (
    <NodeCard data={d} accent="var(--node-schema)">
      <div className="flex items-center gap-2">
        <Box className="size-3.5 shrink-0 text-node-schema" aria-hidden />
        <span className="truncate text-xs font-semibold text-foreground">{d.label}</span>
      </div>
      {d.sublabel && <p className="mt-1 text-[10px] text-muted-foreground">{d.sublabel}</p>}
    </NodeCard>
  )
})

const AuthNode = memo(function AuthNode({ data }: NodeProps) {
  const d = data as FlowNodeData
  return (
    <NodeCard data={d} accent="var(--node-auth)">
      <div className="flex items-center gap-2">
        <KeyRound className="size-3.5 shrink-0 text-node-auth" aria-hidden />
        <span className="truncate text-xs font-semibold text-foreground">{d.label}</span>
      </div>
      {d.sublabel && <p className="mt-1 text-[10px] text-muted-foreground">{d.sublabel}</p>}
    </NodeCard>
  )
})

const INFRA_ICONS: Partial<Record<NodeKind, typeof Database>> = {
  database: Database,
  cache: Zap,
  queue: ListOrdered,
  storage: HardDrive,
  external: Cloud,
}

const INFRA_COLORS: Partial<Record<NodeKind, string>> = {
  database: "var(--node-database)",
  cache: "var(--node-cache)",
  queue: "var(--node-queue)",
  storage: "var(--node-external)",
  external: "var(--node-external)",
}

const InfraNode = memo(function InfraNode({ data }: NodeProps) {
  const d = data as FlowNodeData
  const Icon = INFRA_ICONS[d.kind] ?? Cloud
  const color = INFRA_COLORS[d.kind] ?? "var(--node-external)"
  return (
    <NodeCard data={d} accent={color}>
      <div className="flex items-center gap-2">
        <Icon className="size-3.5 shrink-0" style={{ color }} aria-hidden />
        <span className="truncate text-xs font-semibold text-foreground">{d.label}</span>
      </div>
      {d.sublabel && <p className="mt-1 text-[10px] text-muted-foreground">{d.sublabel}</p>}
    </NodeCard>
  )
})

export const NODE_TYPES = {
  endpoint: EndpointNode,
  schema: SchemaNode,
  auth: AuthNode,
  infra: InfraNode,
}
