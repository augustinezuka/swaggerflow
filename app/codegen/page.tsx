"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { FileCode2, Loader2 } from "lucide-react"
import { CodegenShell } from "@/components/codegen/codegen-shell"
import { SpecFallback } from "@/components/shared/spec-fallback"
import { useLoadedSpec } from "@/lib/spec-loader"

export default function CodegenPage() {
  const router = useRouter()
  const { project, ready, load } = useLoadedSpec()
  const [redirecting, setRedirecting] = useState(false)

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
          title="Generate a typed API client"
          description="Load a spec to power Orval code generation and auto-test suites."
          onLoad={load}
        />
      </main>
    )
  }

  return <CodegenShell project={project} />
}
