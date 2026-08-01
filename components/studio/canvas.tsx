"use client"

import { useCallback, useEffect, useMemo, useRef } from "react"
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Edge,
} from "@xyflow/react"
import "@xyflow/react/dist/style.css"
import { buildGraph, type FlowNodeData, type SwaggerFlowNode } from "@/lib/openapi/graph"
import { applyLayout } from "@/lib/openapi/layouts"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import { useSwaggerFlow, type NodeFilters } from "@/lib/store"
import { NODE_TYPES } from "./nodes"
import { cn } from "@/lib/utils"

function nodeVisible(node: SwaggerFlowNode, filters: NodeFilters, project: SwaggerFlowProject): boolean {
  const d = node.data
  if (d.kind === "endpoint") {
    const method = (d.method ?? "").toLowerCase() as keyof NodeFilters["methods"]
    if (method in filters.methods && !filters.methods[method]) return false
    if (!filters.showProtected && d.requiresAuth) return false
    if (!filters.showPublic && !d.requiresAuth) return false
    if (!filters.showDeprecated && d.deprecated) return false
    if (filters.tags.length > 0 && !(d.tags ?? []).some((t) => filters.tags.includes(t))) return false
    return true
  }
  if (d.kind === "schema") return filters.showSchemas
  if (d.kind === "auth") return filters.showAuth
  return filters.showInfra
}

export function StudioCanvas({ project }: { project: SwaggerFlowProject }) {
  const layoutMode = useSwaggerFlow((s) => s.layoutMode)
  const filters = useSwaggerFlow((s) => s.filters)
  const searchQuery = useSwaggerFlow((s) => s.searchQuery)
  const selectedNodeId = useSwaggerFlow((s) => s.selectedNodeId)
  const setSelectedNodeId = useSwaggerFlow((s) => s.setSelectedNodeId)
  const activeFlowId = useSwaggerFlow((s) => s.activeFlowId)
  const snapToGrid = useSwaggerFlow((s) => s.snapToGrid)
  const showGrid = useSwaggerFlow((s) => s.showGrid)
  const nodesLocked = useSwaggerFlow((s) => s.nodesLocked)
  const { fitView } = useReactFlow()

  const graph = useMemo(() => buildGraph(project.spec, project.analysis), [project])

  const flowNodeIds = useMemo(() => {
    if (!activeFlowId) return null
    const flow = project.analysis.flows.find((f) => f.id === activeFlowId)
    return flow ? new Set(flow.nodeIds) : null
  }, [activeFlowId, project])

  const { visibleNodes, visibleEdges } = useMemo(() => {
    let nodes = graph.nodes.filter((n) => nodeVisible(n, filters, project))
    if (flowNodeIds) nodes = nodes.filter((n) => flowNodeIds.has(n.id))
    const ids = new Set(nodes.map((n) => n.id))
    const edges = graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target))
    return { visibleNodes: nodes, visibleEdges: edges }
  }, [graph, filters, flowNodeIds, project])

  const laidOut = useMemo(
    () => applyLayout(layoutMode, visibleNodes, visibleEdges),
    [layoutMode, visibleNodes, visibleEdges],
  )

  const [nodes, setNodes, onNodesChange] = useNodesState<SwaggerFlowNode>(laidOut)
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(visibleEdges)

  const layoutKey = useRef("")
  useEffect(() => {
    const key = `${project.id}|${layoutMode}|${laidOut.length}|${visibleEdges.length}|${activeFlowId ?? ""}`
    if (layoutKey.current === key) return
    layoutKey.current = key
    setNodes(laidOut)
    setEdges(visibleEdges)
    requestAnimationFrame(() => fitView({ padding: 0.15, duration: 400 }))
  }, [laidOut, visibleEdges, layoutMode, project.id, activeFlowId, setNodes, setEdges, fitView])

  // search highlighting via classnames
  const q = searchQuery.trim().toLowerCase()
  const decoratedNodes = useMemo(() => {
    if (!q && !selectedNodeId) return nodes
    const neighbors = new Set<string>()
    if (selectedNodeId) {
      neighbors.add(selectedNodeId)
      for (const e of edges) {
        if (e.source === selectedNodeId) neighbors.add(e.target)
        if (e.target === selectedNodeId) neighbors.add(e.source)
      }
    }
    return nodes.map((n) => {
      const d = n.data as FlowNodeData
      const matches = q
        ? `${d.label} ${d.sublabel ?? ""} ${d.method ?? ""}`.toLowerCase().includes(q)
        : false
      const dimmed =
        (q && !matches) || (selectedNodeId && !neighbors.has(n.id))
      return {
        ...n,
        className: cn(q && matches && "sf-node-match", dimmed && "sf-node-dim"),
      }
    })
  }, [nodes, edges, q, selectedNodeId])

  const decoratedEdges = useMemo(() => {
    if (!selectedNodeId) return edges
    return edges.map((e) => ({
      ...e,
      style: {
        ...e.style,
        opacity: e.source === selectedNodeId || e.target === selectedNodeId ? 0.95 : 0.12,
      },
    }))
  }, [edges, selectedNodeId])

  const onNodeClick = useCallback(
    (_: React.MouseEvent, node: SwaggerFlowNode) => setSelectedNodeId(node.id),
    [setSelectedNodeId],
  )
  const onPaneClick = useCallback(() => setSelectedNodeId(null), [setSelectedNodeId])

  return (
    <ReactFlow
      id="sf-canvas"
      nodes={decoratedNodes}
      edges={decoratedEdges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={NODE_TYPES}
      onNodeClick={onNodeClick}
      onPaneClick={onPaneClick}
      nodesDraggable={!nodesLocked}
      snapToGrid={snapToGrid}
      snapGrid={[16, 16]}
      minZoom={0.05}
      fitView
      proOptions={{ hideAttribution: false }}
      className="blueprint-surface"
    >
      {showGrid && (
        <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="rgba(148,163,184,0.18)" />
      )}
      <Controls position="bottom-left" showInteractive={false} />
      <MiniMap
        position="bottom-right"
        pannable
        zoomable
        nodeColor={(n) => {
          const kind = (n.data as FlowNodeData).kind
          return kind === "endpoint"
            ? "#3b82f6"
            : kind === "schema"
              ? "#10b981"
              : kind === "auth"
                ? "#7c3aed"
                : "#f97316"
        }}
        maskColor="rgba(11,15,23,0.75)"
        style={{ background: "var(--card)" }}
      />
    </ReactFlow>
  )
}
