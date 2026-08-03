"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { analyzeSpec } from "@/lib/openapi/analyze"
import { parseSpecText } from "@/lib/openapi/parse"
import { SAMPLE_SPEC } from "@/lib/openapi/sample-spec"
import type { SwaggerFlowProject } from "@/lib/openapi/types"
import { loadSessionSpec } from "@/lib/store"

// Shared hook for the standalone /tester and /codegen pages. Bridges the spec
// from the studio session (sessionStorage) and lets users paste a fresh one.

const CURRENT_KEY = "swaggerflow:current"

export function useLoadedSpec() {
  const [project, setProject] = useState<SwaggerFlowProject | null>(null)
  const [rawText, setRawText] = useState<string>("")
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)

  const load = useCallback((text: string, name?: string) => {
    try {
      const { spec, format } = parseSpecText(text)
      const next: SwaggerFlowProject = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: name ?? spec.info.title,
        createdAt: Date.now(),
        rawText: text,
        format,
        spec,
        analysis: analyzeSpec(spec),
      }
      try {
        sessionStorage.setItem(CURRENT_KEY, text)
      } catch {
        // ignore quota errors
      }
      setProject(next)
      setRawText(text)
      setError(null)
      return next
    } catch (e) {
      setProject(null)
      setError(e instanceof Error ? e.message : "Failed to parse specification")
      return null
    }
  }, [])

  useEffect(() => {
    const raw = loadSessionSpec()
    if (raw) {
      load(raw)
    }
    setReady(true)
  }, [load])

  const result = useMemo(
    () => ({ project, rawText, error, ready, load }),
    [project, rawText, error, ready, load],
  )
  return result
}

export { SAMPLE_SPEC }
