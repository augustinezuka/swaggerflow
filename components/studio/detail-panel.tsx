"use client"

import Link from "next/link"
import { FlaskConical, X } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { explainNode } from "@/lib/openapi/analyze"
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

export function DetailPanel({ project }: { project: SwaggerFlowProject }) {
  const selectedNodeId = useSwaggerFlow((s) => s.selectedNodeId)
  const setSelectedNodeId = useSwaggerFlow((s) => s.setSelectedNodeId)
  if (!selectedNodeId) return null

  const { spec, analysis } = project
  const explanation = explainNode(selectedNodeId, spec, analysis)
  const ep = spec.endpoints.find((e) => e.id === selectedNodeId)
  const schema = spec.schemas.find((s) => s.id === selectedNodeId)
  const auth = spec.securitySchemes.find((s) => s.id === selectedNodeId)
  const infra = analysis.infrastructure.find((i) => `infra:${i.name}` === selectedNodeId)

  return (
    <aside
      className="absolute inset-y-0 right-0 z-10 w-full max-w-sm border-l border-border bg-card/95 backdrop-blur"
      aria-label="Node details"
    >
      <div className="flex items-start justify-between gap-2 border-b border-border p-4">
        <div className="min-w-0">
          {ep && (
            <div className="flex items-center gap-2">
              <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-bold uppercase", METHOD_COLORS[ep.method])}>
                {ep.method}
              </span>
              <h2 className="truncate font-mono text-sm text-foreground">{ep.path}</h2>
            </div>
          )}
          {schema && <h2 className="truncate text-sm font-semibold text-foreground">{schema.name}</h2>}
          {auth && <h2 className="truncate text-sm font-semibold text-foreground">{auth.name}</h2>}
          {infra && <h2 className="truncate text-sm font-semibold text-foreground">{infra.name}</h2>}
          {!ep && !schema && !auth && !infra && (
            <h2 className="truncate text-sm font-semibold text-foreground">{selectedNodeId}</h2>
          )}
        </div>
        <Button variant="ghost" size="icon-xs" onClick={() => setSelectedNodeId(null)}>
          <X className="size-3.5" aria-hidden />
          <span className="sr-only">Close details</span>
        </Button>
      </div>

      <ScrollArea className="h-[calc(100%-61px)]">
        <div className="flex flex-col gap-4 p-4">
          <section aria-label="Explanation">
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              What this means
            </h3>
            <div className="flex flex-col gap-2">
              {explanation.map((line, i) => (
                <p key={i} className="text-xs leading-5 text-foreground/85">
                  {line}
                </p>
              ))}
            </div>
          </section>

          {ep && (
            <>
              <Link
                href={`/tester?ep=${encodeURIComponent(ep.id)}`}
                className="inline-flex w-fit items-center gap-1.5 rounded-lg border border-border bg-primary/10 px-2.5 py-1.5 text-xs font-medium text-primary transition-colors hover:bg-primary/20"
              >
                <FlaskConical className="size-3.5" aria-hidden />
                Test this endpoint
              </Link>
              <Separator />
              {ep.parameters.length > 0 && (
                <section aria-label="Parameters">
                  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    Parameters
                  </h3>
                  <ul className="flex flex-col gap-1.5">
                    {ep.parameters.map((p) => (
                      <li key={`${p.in}-${p.name}`} className="flex items-center gap-2 text-xs">
                        <code className="font-mono text-foreground">{p.name}</code>
                        <Badge variant="secondary" className="text-[9px]">{p.in}</Badge>
                        <span className="text-muted-foreground">{p.type}</span>
                        {p.required && <span className="text-node-error">required</span>}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
              <section aria-label="Responses">
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Responses
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {ep.responses.map((r) => (
                    <li key={r.status} className="flex items-center gap-2 text-xs">
                      <span className={cn("font-mono font-semibold", r.isError ? "text-node-error" : "text-node-schema")}>
                        {r.status}
                      </span>
                      {r.schemaRef && <code className="font-mono text-foreground/80">{r.schemaRef}</code>}
                      <span className="truncate text-muted-foreground">{r.description}</span>
                    </li>
                  ))}
                </ul>
              </section>
              {ep.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {ep.tags.map((t) => (
                    <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>
                  ))}
                </div>
              )}
            </>
          )}

          {schema && schema.properties.length > 0 && (
            <>
              <Separator />
              <section aria-label="Fields">
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Fields ({schema.properties.length})
                </h3>
                <ul className="flex flex-col gap-1.5">
                  {schema.properties.map((p) => (
                    <li key={p.name} className="flex items-center gap-2 text-xs">
                      <code className="font-mono text-foreground">{p.name}</code>
                      <span className="text-muted-foreground">{p.ref ?? p.itemsRef ? `${p.type} → ${p.ref ?? p.itemsRef}` : p.type}</span>
                      {p.required && <span className="text-node-error">required</span>}
                      {p.enum && <Badge variant="secondary" className="text-[9px]">enum</Badge>}
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {auth && (
            <>
              <Separator />
              <section aria-label="Protected endpoints">
                <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Secures {new Set(auth.usedByEndpoints).size} endpoints
                </h3>
                <ul className="flex flex-col gap-1">
                  {[...new Set(auth.usedByEndpoints)].slice(0, 12).map((id) => {
                    const e = spec.endpoints.find((x) => x.id === id)
                    if (!e) return null
                    return (
                      <li key={id} className="truncate font-mono text-[11px] text-foreground/80">
                        <span className="uppercase text-muted-foreground">{e.method}</span> {e.path}
                      </li>
                    )
                  })}
                </ul>
              </section>
            </>
          )}

          {infra && (
            <>
              <Separator />
              <p className="text-xs leading-5 text-muted-foreground">{infra.reason}</p>
              <Badge variant="outline" className="w-fit text-[10px]">
                {infra.confidence}% confidence · {infra.kind}
              </Badge>
            </>
          )}
        </div>
      </ScrollArea>
    </aside>
  )
}
