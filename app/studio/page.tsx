"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Loader2 } from "lucide-react"
import { loadSessionSpec, useSwaggerFlow } from "@/lib/store"
import { StudioShell } from "@/components/studio/studio-shell"

export default function StudioPage() {
  const router = useRouter()
  const project = useSwaggerFlow((s) => s.project)
  const loadFromText = useSwaggerFlow((s) => s.loadFromText)
  const [restoring, setRestoring] = useState(true)

  useEffect(() => {
    if (project) {
      setRestoring(false)
      return
    }
    const raw = loadSessionSpec()
    if (raw) {
      try {
        loadFromText(raw)
      } catch {
        router.replace("/")
      }
      setRestoring(false)
    } else {
      router.replace("/")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (!project) {
    return (
      <main className="blueprint-surface flex min-h-dvh items-center justify-center">
        {restoring && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden />
            Restoring your workspace…
          </div>
        )}
      </main>
    )
  }

  return <StudioShell project={project} />
}
