"use client"

import { useMemo, useState } from "react"
import { Copy, Download, Loader2, Timer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { downloadText } from "@/lib/openapi/export"
import { prettyBody, statusColor, type ResponseRecord } from "@/lib/testing/request"
import { cn } from "@/lib/utils"

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

export function ResponseView({ response, loading }: { response: ResponseRecord | null; loading: boolean }) {
  const [tab, setTab] = useState("body")
  const pretty = useMemo(() => (response ? prettyBody(response.body) : ""), [response])

  const copyBody = async () => {
    if (!response) return
    try {
      await navigator.clipboard.writeText(response.body)
    } catch {
      // ignore
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#0a0e16]">
      <div className="flex shrink-0 items-center gap-2 border-b border-border/70 px-3 py-2">
        {loading ? (
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Loader2 className="size-3.5 animate-spin" aria-hidden />
            Sending request…
          </span>
        ) : response ? (
          <>
            <span
              className={cn(
                "rounded-md border border-border bg-card/60 px-2 py-0.5 font-mono text-xs font-semibold",
                statusColor(response.status),
              )}
            >
              {response.status} {response.statusText}
            </span>
            <span className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground">
              <Timer className="size-3" aria-hidden />
              {response.ms}ms
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">{formatBytes(response.sizeBytes)}</span>
            <span className="hidden min-w-0 flex-1 truncate text-right font-mono text-[10px] text-muted-foreground lg:block">
              {response.url}
            </span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">No response yet — send a request to see results</span>
        )}
        {response && (
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <Button variant="ghost" size="icon-sm" onClick={copyBody} title="Copy response body">
              <Copy className="size-3.5" aria-hidden />
            </Button>
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => downloadText(`response-${response.status}.txt`, response.body)}
              title="Download response"
            >
              <Download className="size-3.5" aria-hidden />
            </Button>
          </div>
        )}
      </div>

      {response && (
        <Tabs value={tab} onValueChange={(v) => setTab(v as string)} className="flex min-h-0 flex-1 flex-col p-3">
          <TabsList className="mb-2 self-start bg-muted/60">
            <TabsTrigger value="body" className="text-xs">Body</TabsTrigger>
            <TabsTrigger value="headers" className="text-xs">Headers ({response.headers.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="body" className="min-h-0 flex-1">
            <ScrollArea className="h-full rounded-lg border border-border/60 bg-[#080c13]">
              <pre className="p-3 font-mono text-[11.5px] leading-relaxed break-words whitespace-pre-wrap text-[#c9d4e8]">
                {pretty || "(empty body)"}
              </pre>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="headers" className="min-h-0 flex-1">
            <ScrollArea className="h-full rounded-lg border border-border/60 bg-[#080c13]">
              <dl className="divide-y divide-border/50">
                {response.headers.map((h) => (
                  <div key={h.key} className="flex gap-3 px-3 py-1.5 font-mono text-[11px]">
                    <dt className="w-40 shrink-0 text-muted-foreground">{h.key}</dt>
                    <dd className="min-w-0 break-all text-[#c9d4e8]">{h.value}</dd>
                  </div>
                ))}
              </dl>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
