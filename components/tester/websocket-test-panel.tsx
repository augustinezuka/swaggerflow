"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Plug, PlugZap, Send } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

interface WsMessage {
  id: string
  dir: "in" | "out"
  text: string
  ts: number
}

type ConnState = "idle" | "connecting" | "open" | "closed"

export function WebSocketTestPanel() {
  const [url, setUrl] = useState("wss://echo.websocket.org")
  const [state, setState] = useState<ConnState>("idle")
  const [input, setInput] = useState("")
  const [messages, setMessages] = useState<WsMessage[]>([])
  const [autoScroll, setAutoScroll] = useState(true)
  const wsRef = useRef<WebSocket | null>(null)
  const seqRef = useRef(0)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (autoScroll) bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, autoScroll])

  useEffect(() => {
    return () => {
      wsRef.current?.close()
    }
  }, [])

  const push = (dir: WsMessage["dir"], text: string) => {
    seqRef.current += 1
    setMessages((prev) => [...prev, { id: `${Date.now()}-${seqRef.current}`, dir, text, ts: Date.now() }])
  }

  const connect = () => {
    if (wsRef.current || state === "connecting" || state === "open") return
    if (!url.trim()) return
    setState("connecting")
    push("out", `> connecting to ${url}`)
    let ws: WebSocket
    try {
      ws = new WebSocket(url.trim())
    } catch (e) {
      setState("closed")
      push("in", `! failed to connect: ${e instanceof Error ? e.message : String(e)}`)
      return
    }
    wsRef.current = ws
    ws.onopen = () => {
      setState("open")
      push("in", "< connection opened")
    }
    ws.onmessage = (event) => {
      const text = typeof event.data === "string" ? event.data : `[${event.data?.constructor?.name ?? "binary"}]`
      push("in", text)
    }
    ws.onerror = () => {
      push("in", "! websocket error")
    }
    ws.onclose = (event) => {
      setState("closed")
      push("in", `< connection closed (code ${event.code}${event.reason ? `: ${event.reason}` : ""})`)
      wsRef.current = null
    }
  }

  const disconnect = () => {
    if (wsRef.current && (state === "open" || state === "connecting")) {
      wsRef.current.close()
    }
    wsRef.current = null
  }

  const send = () => {
    const text = input.trim()
    if (!text || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
    wsRef.current.send(text)
    push("out", text)
    setInput("")
  }

  const statusColor =
    state === "open"
      ? "bg-node-schema"
      : state === "connecting"
        ? "bg-node-external"
        : state === "closed"
          ? "bg-destructive"
          : "bg-muted-foreground/40"

  return (
    <div className="flex flex-1 flex-col overflow-y-auto p-4">
      <p className="mb-3 text-xs leading-relaxed text-muted-foreground">
        Connect to a WebSocket endpoint and exchange messages in real time. Note: browsers can't set
        custom headers on WebSocket connections — pass auth as a query parameter instead.
      </p>

      <div className="flex items-center gap-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="wss://echo.websocket.org" className="flex-1 font-mono text-xs" />
        {state === "open" || state === "connecting" ? (
          <Button variant="destructive" onClick={disconnect} disabled={state !== "open" && state !== "connecting"} className="gap-1.5">
            {state === "connecting" ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <PlugZap className="size-3.5" aria-hidden />}
            Disconnect
          </Button>
        ) : (
          <Button onClick={connect} disabled={!url.trim()} className="gap-1.5">
            <Plug className="size-3.5" aria-hidden />
            Connect
          </Button>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
        <span className={cn("size-2 rounded-full", statusColor)} aria-hidden />
        <span className="capitalize">{state}</span>
        {state === "open" && <span className="font-mono text-[10px]">{url}</span>}
        <label className="ml-auto flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} className="size-3.5 accent-[var(--primary)]" />
          auto-scroll
        </label>
      </div>

      <div className="mt-3 min-h-0 flex-1 rounded-lg border border-border/60 bg-[#080c13]">
        <ScrollArea className="h-full max-h-[50vh]">
          <div className="flex flex-col gap-1 p-3">
            {messages.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">No messages yet</p>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={cn(
                    "max-w-[85%] rounded-lg border px-2.5 py-1.5 font-mono text-[11.5px] break-words whitespace-pre-wrap",
                    m.dir === "in"
                      ? "self-start border-node-schema/30 bg-node-schema/10 text-[#c9d4e8]"
                      : "self-end border-node-endpoint/30 bg-node-endpoint/10 text-[#c9d4e8]",
                  )}
                >
                  <span className={cn("mr-1.5 text-[9px]", m.dir === "in" ? "text-node-schema" : "text-node-endpoint")}>
                    {m.dir === "in" ? "IN" : "OUT"}
                  </span>
                  {m.text}
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>
        </ScrollArea>
      </div>

      <div className="mt-3 flex items-end gap-2">
        <Textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) send()
          }}
          placeholder="Message to send… (Ctrl+Enter to send)"
          className="min-h-16 resize-none font-mono text-xs"
        />
        <Button onClick={send} disabled={state !== "open" || !input.trim()} className="gap-1.5">
          <Send className="size-3.5" aria-hidden />
          Send
        </Button>
      </div>
    </div>
  )
}
