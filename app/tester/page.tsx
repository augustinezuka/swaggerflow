"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2, Terminal } from "lucide-react"
import { SpecFallback } from "@/components/shared/spec-fallback"
import { TesterShell } from "@/components/tester/tester-shell"
import { useLoadedSpec } from "@/lib/spec-loader"

export default function TesterPage() {
  const router = useRouter()
  const { project, ready, load } = useLoadedSpec()
  const [redirecting, setRedirecting] = useState(false)
  const [initialEndpointId, setInitialEndpointId] = useState<string | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const ep = params.get("ep")
    if (ep) setInitialEndpointId(ep)
  }, [])

  useEffect(() => {
    if (ready && !project && !redirecting) {
      const timer = setTimeout(() => setRedirecting(true), 600)
      return () => clearTimeout(timer)
    }
  }, [ready, project, redirecting])

  if (!ready) {
    return (
      <main className="blueprint-surface flex min-h-dvh items-center justify-center">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" aria-hidden />
          Loading workspace…
        </div>
      </main>
    )
  }

  if (!project) {
    return (
      <main className="blueprint-surface min-h-dvh">
        <SpecFallback
          title="Manually test your API"
          description="Pick an endpoint, fill in parameters, credentials, and a body — then send the request and inspect the raw response."
          onLoad={load}
        />
      </main>
    )
  }

  return <TesterShell project={project} initialEndpointId={initialEndpointId ?? undefined} />
}
