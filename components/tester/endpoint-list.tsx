"use client"

import { useMemo, useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import type { ParsedEndpoint, ParsedSpec } from "@/lib/openapi/types"
import { cn } from "@/lib/utils"

const METHOD_COLORS: Record<string, string> = {
  GET: "text-node-schema",
  POST: "text-node-endpoint",
  PUT: "text-node-cache",
  PATCH: "text-node-external",
  DELETE: "text-destructive",
  HEAD: "text-muted-foreground",
  OPTIONS: "text-muted-foreground",
}

const METHOD_FILTERS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const

export function EndpointList({
  spec,
  selectedId,
  onSelect,
}: {
  spec: ParsedSpec
  selectedId: string | null
  onSelect: (ep: ParsedEndpoint) => void
}) {
  const [search, setSearch] = useState("")
  const [method, setMethod] = useState<string | null>(null)

  const groups = useMemo(() => {
    const filtered = spec.endpoints.filter((ep) => {
      if (method && ep.method.toUpperCase() !== method) return false
      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (
        ep.path.toLowerCase().includes(q) ||
        (ep.summary ?? "").toLowerCase().includes(q) ||
        (ep.operationId ?? "").toLowerCase().includes(q) ||
        ep.tags.some((t) => t.toLowerCase().includes(q))
      )
    })
    const map = new Map<string, ParsedEndpoint[]>()
    for (const ep of filtered) {
      const tag = ep.tags[0] ?? "untagged"
      if (!map.has(tag)) map.set(tag, [])
      map.get(tag)!.push(ep)
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [spec, search, method])

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 space-y-2 border-b border-border p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search endpoints…"
            className="h-8 pl-8 text-xs"
            aria-label="Search endpoints"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          <button
            type="button"
            onClick={() => setMethod(null)}
            className={cn(
              "rounded-md border border-border px-1.5 py-0.5 font-mono text-[10px] transition-colors",
              method === null ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            all
          </button>
          {METHOD_FILTERS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(method === m ? null : m)}
              className={cn(
                "rounded-md border border-border px-1.5 py-0.5 font-mono text-[10px] transition-colors",
                method === m ? "bg-primary/15 text-primary" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {groups.length === 0 ? (
          <p className="p-4 text-center text-xs text-muted-foreground">No endpoints match</p>
        ) : (
          groups.map(([tag, endpoints]) => (
            <div key={tag} className="border-b border-border/60 pb-1">
              <p className="px-3 pt-3 pb-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                {tag}
                <span className="ml-1.5 text-muted-foreground/60">({endpoints.length})</span>
              </p>
              <ul>
                {endpoints.map((ep) => (
                  <li key={ep.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(ep)}
                      className={cn(
                        "flex w-full items-center gap-2 px-3 py-1.5 text-left transition-colors hover:bg-accent/60",
                        selectedId === ep.id && "bg-primary/10",
                      )}
                    >
                      <span
                        className={cn(
                          "w-14 shrink-0 font-mono text-[10px] font-semibold",
                          METHOD_COLORS[ep.method.toUpperCase()] ?? "text-muted-foreground",
                        )}
                      >
                        {ep.method.toUpperCase()}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-mono text-[11px] text-foreground">{ep.path}</span>
                        {ep.summary && (
                          <span className="block truncate text-[10px] text-muted-foreground">{ep.summary}</span>
                        )}
                      </span>
                      {ep.requiresAuth && (
                        <span className="size-1.5 shrink-0 rounded-full bg-node-auth" title="Requires auth" aria-hidden />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))
        )}
      </div>
    </div>
  )
}
