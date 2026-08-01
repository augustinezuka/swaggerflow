"use client"

import { AlertTriangle, Database, Info, KeyRound, OctagonAlert, Workflow } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Progress, ProgressTrack, ProgressIndicator } from "@/components/ui/progress"
import { ScrollArea } from "@/components/ui/scroll-area"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import { cn } from "@/lib/utils"

function scoreColor(v: number): string {
  return v >= 75 ? "text-node-schema" : v >= 50 ? "text-node-external" : "text-node-error"
}

const SEVERITY_META = {
  critical: { icon: OctagonAlert, cls: "text-node-error border-node-error/30 bg-node-error/5" },
  warning: { icon: AlertTriangle, cls: "text-node-external border-node-external/30 bg-node-external/5" },
  info: { icon: Info, cls: "text-node-endpoint border-node-endpoint/30 bg-node-endpoint/5" },
} as const

export function DashboardView({ project }: { project: SwaggerFlowProject }) {
  const { spec, analysis } = project
  const { scores } = analysis

  const scoreRows: [string, number][] = [
    ["Architecture score", scores.architectureScore],
    ["Documentation quality", scores.documentationQuality],
    ["Endpoint consistency", scores.endpointConsistency],
    ["Schema reuse", scores.schemaReuse],
    ["Security coverage", scores.securityCoverage],
  ]

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
        <section aria-label="Business summary" className="rounded-xl border border-border bg-card/70 p-5">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h2 className="text-sm font-semibold text-foreground">Business summary</h2>
            <Badge variant="secondary" className="text-[10px]">{analysis.domain}</Badge>
          </div>
          <p className="text-sm leading-6 text-foreground/85">{analysis.businessSummary}</p>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              [spec.endpoints.length, "Endpoints"],
              [spec.schemas.length, "Schemas"],
              [spec.securitySchemes.length, "Auth schemes"],
              [analysis.entities.length, "Inferred entities"],
            ].map(([value, label]) => (
              <div key={label} className="rounded-lg border border-border/60 bg-secondary/30 px-3 py-2.5">
                <div className="text-xl font-semibold text-foreground">{value}</div>
                <div className="text-[11px] text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-2">
          <section aria-label="Scores" className="rounded-xl border border-border bg-card/70 p-5">
            <h2 className="mb-4 text-sm font-semibold text-foreground">Architecture scores</h2>
            <div className="flex flex-col gap-4">
              {scoreRows.map(([label, value]) => (
                <div key={label}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{label}</span>
                    <span className={cn("font-semibold", scoreColor(value))}>{value}/100</span>
                  </div>
                  <Progress value={value}>
                    <ProgressTrack className="h-1.5">
                      <ProgressIndicator />
                    </ProgressTrack>
                  </Progress>
                </div>
              ))}
              <div className="flex items-center justify-between rounded-lg border border-border/60 bg-secondary/30 px-3 py-2 text-xs">
                <span className="text-muted-foreground">API complexity</span>
                <span className="font-semibold text-foreground">{scores.apiComplexity}/100</span>
              </div>
            </div>
          </section>

          <section aria-label="Entities" className="rounded-xl border border-border bg-card/70 p-5">
            <div className="mb-4 flex items-center gap-2">
              <Database className="size-4 text-node-database" aria-hidden />
              <h2 className="text-sm font-semibold text-foreground">Inferred entities</h2>
            </div>
            {analysis.entities.length === 0 ? (
              <p className="text-xs text-muted-foreground">No entities could be inferred from this spec.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {analysis.entities.slice(0, 8).map((e) => (
                  <li key={e.name} className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-secondary/30 px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-foreground">{e.name}</div>
                      <div className="text-[10px] text-muted-foreground">{e.confidence}% confidence</div>
                    </div>
                    <div className="flex gap-1">
                      {(["create", "read", "update", "delete", "list"] as const).map((op) => (
                        <span
                          key={op}
                          title={op}
                          className={cn(
                            "flex size-5 items-center justify-center rounded text-[9px] font-bold uppercase",
                            e.crud[op] ? "bg-node-schema/15 text-node-schema" : "bg-muted text-muted-foreground/40",
                          )}
                        >
                          {op[0]}
                        </span>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Authentication" className="rounded-xl border border-border bg-card/70 p-5">
            <div className="mb-4 flex items-center gap-2">
              <KeyRound className="size-4 text-node-auth" aria-hidden />
              <h2 className="text-sm font-semibold text-foreground">Authentication</h2>
            </div>
            {analysis.authSummary.length === 0 ? (
              <p className="text-xs text-muted-foreground">No security schemes declared in this specification.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {analysis.authSummary.map((line) => (
                  <li key={line} className="rounded-lg border border-border/60 bg-secondary/30 px-3 py-2 text-xs leading-5 text-foreground/85">
                    {line}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-label="Infrastructure" className="rounded-xl border border-border bg-card/70 p-5">
            <div className="mb-4 flex items-center gap-2">
              <Workflow className="size-4 text-node-cache" aria-hidden />
              <h2 className="text-sm font-semibold text-foreground">Implied infrastructure</h2>
            </div>
            {analysis.infrastructure.length === 0 ? (
              <p className="text-xs text-muted-foreground">No backing infrastructure could be inferred.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {analysis.infrastructure.map((i) => (
                  <li key={i.name} className="rounded-lg border border-border/60 bg-secondary/30 px-3 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-foreground">{i.name}</span>
                      <Badge variant="outline" className="text-[9px]">{i.kind} · {i.confidence}%</Badge>
                    </div>
                    <p className="mt-1 text-[11px] leading-4 text-muted-foreground">{i.reason}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section aria-label="Recommendations" className="rounded-xl border border-border bg-card/70 p-5">
          <h2 className="mb-4 text-sm font-semibold text-foreground">
            Recommendations ({analysis.recommendations.length})
          </h2>
          {analysis.recommendations.length === 0 ? (
            <p className="text-xs text-muted-foreground">No issues detected — this spec looks healthy.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {analysis.recommendations.map((r) => {
                const meta = SEVERITY_META[r.severity]
                const Icon = meta.icon
                return (
                  <li key={r.title + r.detail} className={cn("flex gap-3 rounded-lg border px-3 py-2.5", meta.cls)}>
                    <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-foreground">{r.title}</div>
                      <p className="mt-0.5 text-[11px] leading-4 text-muted-foreground">{r.detail}</p>
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      </div>
    </ScrollArea>
  )
}
