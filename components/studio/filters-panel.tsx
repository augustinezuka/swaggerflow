"use client"

import { RotateCcw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import { useSwaggerFlow, type MethodFilters } from "@/lib/store"
import { cn } from "@/lib/utils"

const METHOD_COLORS: Record<string, string> = {
  get: "text-node-endpoint",
  post: "text-node-schema",
  put: "text-node-database",
  patch: "text-node-external",
  delete: "text-node-error",
}

function Toggle({
  label,
  active,
  onClick,
  className,
}: {
  label: string
  active: boolean
  onClick: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
        active
          ? "border-primary/40 bg-primary/10 text-foreground"
          : "border-border bg-transparent text-muted-foreground opacity-60 hover:opacity-100",
        className,
      )}
    >
      {label}
    </button>
  )
}

export function FiltersPanel({ project }: { project: SwaggerFlowProject }) {
  const filters = useSwaggerFlow((s) => s.filters)
  const setFilters = useSwaggerFlow((s) => s.setFilters)
  const resetFilters = useSwaggerFlow((s) => s.resetFilters)
  const activeFlowId = useSwaggerFlow((s) => s.activeFlowId)
  const setActiveFlowId = useSwaggerFlow((s) => s.setActiveFlowId)

  const toggleMethod = (m: keyof MethodFilters) =>
    setFilters({ methods: { ...filters.methods, [m]: !filters.methods[m] } })

  const toggleTag = (tag: string) => {
    const tags = filters.tags.includes(tag)
      ? filters.tags.filter((t) => t !== tag)
      : [...filters.tags, tag]
    setFilters({ tags })
  }

  return (
    <ScrollArea className="h-full">
      <div className="flex flex-col gap-5 p-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Filters</h2>
          <Button variant="ghost" size="icon-xs" onClick={resetFilters} title="Reset filters">
            <RotateCcw className="size-3" aria-hidden />
            <span className="sr-only">Reset filters</span>
          </Button>
        </div>

        <section aria-label="HTTP methods">
          <h3 className="mb-2 text-[11px] font-medium text-muted-foreground">Methods</h3>
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(filters.methods) as (keyof MethodFilters)[]).map((m) => (
              <Toggle
                key={m}
                label={m.toUpperCase()}
                active={filters.methods[m]}
                onClick={() => toggleMethod(m)}
                className={filters.methods[m] ? METHOD_COLORS[m] : undefined}
              />
            ))}
          </div>
        </section>

        <section aria-label="Access">
          <h3 className="mb-2 text-[11px] font-medium text-muted-foreground">Access</h3>
          <div className="flex flex-wrap gap-1.5">
            <Toggle label="Public" active={filters.showPublic} onClick={() => setFilters({ showPublic: !filters.showPublic })} />
            <Toggle label="Protected" active={filters.showProtected} onClick={() => setFilters({ showProtected: !filters.showProtected })} />
            <Toggle label="Deprecated" active={filters.showDeprecated} onClick={() => setFilters({ showDeprecated: !filters.showDeprecated })} />
          </div>
        </section>

        <section aria-label="Node types">
          <h3 className="mb-2 text-[11px] font-medium text-muted-foreground">Node types</h3>
          <div className="flex flex-wrap gap-1.5">
            <Toggle label="Schemas" active={filters.showSchemas} onClick={() => setFilters({ showSchemas: !filters.showSchemas })} />
            <Toggle label="Auth" active={filters.showAuth} onClick={() => setFilters({ showAuth: !filters.showAuth })} />
            <Toggle label="Infrastructure" active={filters.showInfra} onClick={() => setFilters({ showInfra: !filters.showInfra })} />
          </div>
        </section>

        {project.spec.tags.length > 0 && (
          <section aria-label="Tags">
            <h3 className="mb-2 text-[11px] font-medium text-muted-foreground">
              Tags {filters.tags.length > 0 && `(${filters.tags.length} selected)`}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {project.spec.tags.map((tag) => (
                <Toggle
                  key={tag.name}
                  label={`${tag.name} · ${tag.endpointCount}`}
                  active={filters.tags.length === 0 || filters.tags.includes(tag.name)}
                  onClick={() => toggleTag(tag.name)}
                />
              ))}
            </div>
          </section>
        )}

        {project.analysis.flows.length > 0 && (
          <section aria-label="Detected flows">
            <h3 className="mb-2 text-[11px] font-medium text-muted-foreground">Focus on flow</h3>
            <div className="flex flex-col gap-1">
              <Toggle label="Entire architecture" active={activeFlowId === null} onClick={() => setActiveFlowId(null)} className="text-left" />
              {project.analysis.flows.map((flow) => (
                <Toggle
                  key={flow.id}
                  label={flow.name}
                  active={activeFlowId === flow.id}
                  onClick={() => setActiveFlowId(activeFlowId === flow.id ? null : flow.id)}
                  className="text-left"
                />
              ))}
            </div>
          </section>
        )}

        <section aria-label="Legend">
          <h3 className="mb-2 text-[11px] font-medium text-muted-foreground">Legend</h3>
          <ul className="flex flex-col gap-1.5 text-[11px] text-muted-foreground">
            {[
              ["bg-node-endpoint", "Endpoint"],
              ["bg-node-schema", "Schema / model"],
              ["bg-node-auth", "Security scheme"],
              ["bg-node-database", "Database (inferred)"],
              ["bg-node-cache", "Cache (inferred)"],
              ["bg-node-queue", "Queue (inferred)"],
              ["bg-node-external", "External service"],
            ].map(([cls, label]) => (
              <li key={label} className="flex items-center gap-2">
                <span className={cn("size-2 rounded-full", cls)} aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </ScrollArea>
  )
}
