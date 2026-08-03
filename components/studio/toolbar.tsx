"use client"

import { useCallback } from "react"
import Link from "next/link"
import { useReactFlow } from "@xyflow/react"
import { toPng } from "html-to-image"
import {
  ArrowLeft,
  Check,
  Download,
  FlaskConical,
  Grid3x3,
  LayoutGrid,
  Lock,
  LockOpen,
  Magnet,
  Network,
  Search,
  Wand2,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ThemeControls } from "@/components/theme/theme-controls"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { buildGraph } from "@/lib/openapi/graph"
import { downloadDataUrl, downloadText, toGraphJson, toGraphviz, toMermaid, toPlantUml } from "@/lib/openapi/export"
import { LAYOUT_LABELS, type LayoutMode } from "@/lib/openapi/layouts"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import { useSwaggerFlow } from "@/lib/store"
import { cn } from "@/lib/utils"

const LAYOUTS = Object.entries(LAYOUT_LABELS) as [LayoutMode, string][]

export function StudioToolbar({ project }: { project: SwaggerFlowProject }) {
  const view = useSwaggerFlow((s) => s.view)
  const setView = useSwaggerFlow((s) => s.setView)
  const layoutMode = useSwaggerFlow((s) => s.layoutMode)
  const setLayoutMode = useSwaggerFlow((s) => s.setLayoutMode)
  const searchQuery = useSwaggerFlow((s) => s.searchQuery)
  const setSearchQuery = useSwaggerFlow((s) => s.setSearchQuery)
  const snapToGrid = useSwaggerFlow((s) => s.snapToGrid)
  const toggleSnapToGrid = useSwaggerFlow((s) => s.toggleSnapToGrid)
  const showGrid = useSwaggerFlow((s) => s.showGrid)
  const toggleShowGrid = useSwaggerFlow((s) => s.toggleShowGrid)
  const nodesLocked = useSwaggerFlow((s) => s.nodesLocked)
  const toggleNodesLocked = useSwaggerFlow((s) => s.toggleNodesLocked)
  const { getNodes, getEdges } = useReactFlow()

  const exportAs = useCallback(
    async (format: "png" | "mermaid" | "dot" | "puml" | "json") => {
      const slug = project.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")
      if (format === "png") {
        const el = document.querySelector<HTMLElement>(".react-flow__viewport")
        if (!el) return
        const bg = getComputedStyle(document.documentElement).getPropertyValue("--background").trim() || "#0B0F17"
        const dataUrl = await toPng(el, { backgroundColor: bg, pixelRatio: 2 })
        downloadDataUrl(`${slug}-architecture.png`, dataUrl)
        return
      }
      let nodes = getNodes()
      let edges = getEdges()
      if (nodes.length === 0) {
        const g = buildGraph(project.spec, project.analysis)
        nodes = g.nodes
        edges = g.edges
      }
      if (format === "mermaid") downloadText(`${slug}.mmd`, toMermaid(nodes as never, edges))
      else if (format === "dot") downloadText(`${slug}.dot`, toGraphviz(nodes as never, edges))
      else if (format === "puml") downloadText(`${slug}.puml`, toPlantUml(nodes as never, edges))
      else downloadText(`${slug}-graph.json`, toGraphJson(project.spec, nodes as never, edges), "application/json")
    },
    [getNodes, getEdges, project],
  )

  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-card/60 px-3 py-2 backdrop-blur">
      <Link
        href="/"
        className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      >
        <ArrowLeft className="size-3.5" aria-hidden />
        <Network className="size-3.5 text-primary" aria-hidden />
        <span className="max-w-40 truncate font-medium text-foreground">{project.name}</span>
      </Link>

      <div className="flex rounded-lg border border-border bg-secondary/50 p-0.5">
        {(["canvas", "dashboard", "flows"] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={cn(
              "rounded-md px-2.5 py-1 text-xs capitalize transition-colors",
              view === v ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {v}
          </button>
        ))}
      </div>

      {view === "canvas" && (
        <>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                  <LayoutGrid className="size-3.5" aria-hidden />
                  {LAYOUT_LABELS[layoutMode]}
                </Button>
              }
            />
            <DropdownMenuContent align="start">
              <DropdownMenuGroup>
                <DropdownMenuLabel>Layout engine</DropdownMenuLabel>
              </DropdownMenuGroup>
              {LAYOUTS.map(([mode, label]) => (
                <DropdownMenuItem key={mode} onClick={() => setLayoutMode(mode)}>
                  <span className="flex-1">{label}</span>
                  {layoutMode === mode && <Check className="size-3.5" aria-hidden />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="relative min-w-40 flex-1 md:max-w-64">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search nodes…"
              className="h-8 pl-8 text-xs"
              aria-label="Search nodes"
            />
          </div>

          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleSnapToGrid}
              aria-pressed={snapToGrid}
              title="Snap to grid"
              className={cn(snapToGrid && "bg-primary/15 text-primary")}
            >
              <Magnet className="size-3.5" aria-hidden />
              <span className="sr-only">Snap to grid</span>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleShowGrid}
              aria-pressed={showGrid}
              title="Toggle grid"
              className={cn(showGrid && "bg-primary/15 text-primary")}
            >
              <Grid3x3 className="size-3.5" aria-hidden />
              <span className="sr-only">Toggle grid</span>
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={toggleNodesLocked}
              aria-pressed={nodesLocked}
              title={nodesLocked ? "Unlock nodes" : "Lock nodes"}
              className={cn(nodesLocked && "bg-primary/15 text-primary")}
            >
              {nodesLocked ? <Lock className="size-3.5" aria-hidden /> : <LockOpen className="size-3.5" aria-hidden />}
              <span className="sr-only">{nodesLocked ? "Unlock nodes" : "Lock nodes"}</span>
            </Button>
          </div>
        </>
      )}

      <div className="ml-auto flex items-center gap-1.5">
        <ThemeControls />
        <Link
          href="/tester"
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <FlaskConical className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Tester</span>
        </Link>
        <Link
          href="/codegen"
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          <Wand2 className="size-3.5" aria-hidden />
          <span className="hidden sm:inline">Codegen</span>
        </Link>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <Button variant="outline" size="sm" className="gap-1.5 text-xs">
                <Download className="size-3.5" aria-hidden />
                Export
              </Button>
            }
          />
          <DropdownMenuContent align="end">
            <DropdownMenuGroup>
              <DropdownMenuLabel>Export diagram</DropdownMenuLabel>
            </DropdownMenuGroup>
            <DropdownMenuItem onClick={() => exportAs("png")}>PNG image</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => exportAs("mermaid")}>Mermaid</DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportAs("dot")}>Graphviz DOT</DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportAs("puml")}>PlantUML</DropdownMenuItem>
            <DropdownMenuItem onClick={() => exportAs("json")}>Graph JSON</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )
}
