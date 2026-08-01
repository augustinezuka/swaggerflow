"use client"

import { useState } from "react"
import { ReactFlowProvider } from "@xyflow/react"
import { PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import { useSwaggerFlow } from "@/lib/store"
import { StudioCanvas } from "./canvas"
import { DashboardView } from "./dashboard-view"
import { DetailPanel } from "./detail-panel"
import { FiltersPanel } from "./filters-panel"
import { FlowsView } from "./flows-view"
import { StudioToolbar } from "./toolbar"
import { cn } from "@/lib/utils"

export function StudioShell({ project }: { project: SwaggerFlowProject }) {
  const view = useSwaggerFlow((s) => s.view)
  const [sidebarOpen, setSidebarOpen] = useState(true)

  return (
    <ReactFlowProvider>
      <div className="flex h-dvh flex-col bg-background">
        <StudioToolbar project={project} />
        <div className="relative flex min-h-0 flex-1">
          {view === "canvas" && (
            <>
              <div
                className={cn(
                  "shrink-0 border-r border-border bg-card/40 transition-all",
                  sidebarOpen ? "w-64" : "w-0 overflow-hidden border-r-0",
                )}
              >
                <FiltersPanel project={project} />
              </div>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setSidebarOpen((o) => !o)}
                className="absolute bottom-3 left-3 z-20 lg:top-3 lg:bottom-auto"
                title={sidebarOpen ? "Hide filters" : "Show filters"}
              >
                {sidebarOpen ? <PanelLeftClose className="size-3.5" aria-hidden /> : <PanelLeftOpen className="size-3.5" aria-hidden />}
                <span className="sr-only">{sidebarOpen ? "Hide filters" : "Show filters"}</span>
              </Button>
              <div className="relative min-w-0 flex-1">
                <StudioCanvas project={project} />
                <DetailPanel project={project} />
              </div>
            </>
          )}
          {view === "dashboard" && (
            <div className="min-w-0 flex-1">
              <DashboardView project={project} />
            </div>
          )}
          {view === "flows" && (
            <div className="min-w-0 flex-1">
              <FlowsView project={project} />
            </div>
          )}
        </div>
      </div>
    </ReactFlowProvider>
  )
}
