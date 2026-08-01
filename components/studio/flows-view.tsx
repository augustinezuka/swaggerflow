"use client"

import { ArrowDown, GitBranch, MoveRight } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import { useSwaggerFlow } from "@/lib/store"
import { cn } from "@/lib/utils"

const METHOD_COLORS: Record<string, string> = {
  get: "bg-node-endpoint/15 text-node-endpoint",
  post: "bg-node-schema/15 text-node-schema",
  put: "bg-node-database/15 text-node-database",
  patch: "bg-node-external/15 text-node-external",
  delete: "bg-node-error/15 text-node-error",
}

export function FlowsView({ project }: { project: SwaggerFlowProject }) {
  const setView = useSwaggerFlow((s) => s.setView)
  const setActiveFlowId = useSwaggerFlow((s) => s.setActiveFlowId)
  const { spec, analysis } = project

  const openOnCanvas = (flowId: string) => {
    setActiveFlowId(flowId)
    setView("canvas")
  }

  if (analysis.flows.length === 0) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-muted-foreground">No flows could be detected in this specification.</p>
      </div>
    )
  }

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto flex max-w-3xl flex-col gap-5 p-6">
        {analysis.flows.map((flow) => {
          const stepIds = flow.steps.length > 0
            ? [flow.steps[0].from, ...flow.steps.map((s) => s.to)]
            : flow.nodeIds.filter((id) => id.startsWith("ep:"))
          const endpoints = stepIds
            .map((id) => spec.endpoints.find((e) => e.id === id))
            .filter((e): e is NonNullable<typeof e> => Boolean(e))
          const schemas = flow.nodeIds.filter((id) => id.startsWith("sc:")).map((id) => id.slice(3))

          return (
            <section key={flow.id} aria-label={flow.name} className="rounded-xl border border-border bg-card/70 p-5">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="size-4 text-node-queue" aria-hidden />
                  <h2 className="text-sm font-semibold text-foreground">{flow.name}</h2>
                </div>
                <Button variant="outline" size="sm" className="gap-1.5 text-xs" onClick={() => openOnCanvas(flow.id)}>
                  View on canvas
                  <MoveRight className="size-3.5" aria-hidden />
                </Button>
              </div>
              <p className="mb-4 text-xs text-muted-foreground">{flow.description}</p>

              <ol className="flex flex-col">
                {endpoints.map((ep, i) => (
                  <li key={ep.id}>
                    <div className="flex items-center gap-2.5 rounded-lg border border-border/60 bg-secondary/30 px-3 py-2">
                      <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-semibold text-primary">
                        {i + 1}
                      </span>
                      <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold uppercase", METHOD_COLORS[ep.method])}>
                        {ep.method}
                      </span>
                      <code className="truncate font-mono text-xs text-foreground">{ep.path}</code>
                      {ep.summary && (
                        <span className="hidden truncate text-[11px] text-muted-foreground sm:inline">{ep.summary}</span>
                      )}
                    </div>
                    {i < endpoints.length - 1 && (
                      <div className="flex justify-center py-1">
                        <ArrowDown className="size-3.5 text-muted-foreground/50" aria-hidden />
                      </div>
                    )}
                  </li>
                ))}
              </ol>

              {schemas.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">Schemas involved:</span>
                  {schemas.map((s) => (
                    <Badge key={s} variant="secondary" className="text-[10px]">{s}</Badge>
                  ))}
                </div>
              )}
            </section>
          )
        })}
      </div>
    </ScrollArea>
  )
}
