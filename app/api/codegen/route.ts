import { NextResponse } from "next/server"
import { generate } from "orval"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"

// Runs Orval programmatically (server-side, Node runtime) and streams the
// generated files back to the browser so code never has to touch disk.

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export type CodegenClient =
  | "fetch"
  | "axios"
  | "axios-functions"
  | "react-query"
  | "vue-query"
  | "svelte-query"
  | "solid-query"
  | "solid-start"
  | "swr"
  | "angular"
  | "angular-query"
  | "zod"
  | "effect"
  | "hono"
  | "mcp"
export type CodegenHttpClient = "fetch" | "axios" | "angular"
export type CodegenMode = "single" | "split" | "tags" | "tags-split"

export const CODEGEN_MODES: CodegenMode[] = ["single", "split", "tags", "tags-split"]

export interface CodegenRequest {
  spec: string
  client?: CodegenClient
  mode?: CodegenMode
  httpClient?: CodegenHttpClient
  baseUrl?: string
  mock?: boolean
  packageName?: string
}

export interface GeneratedFile {
  path: string
  content: string
}

function detectFormat(text: string): "json" | "yaml" {
  return text.trim().startsWith("{") || text.trim().startsWith("[") ? "json" : "yaml"
}

function walk(dir: string, base: string, files: GeneratedFile[]): void {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      walk(full, base, files)
    } else {
      const rel = path.relative(base, full).split(path.sep).join("/")
      files.push({ path: rel, content: fs.readFileSync(full, "utf8") })
    }
  }
}

export async function POST(request: Request) {
  let body: CodegenRequest
  try {
    body = (await request.json()) as CodegenRequest
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 })
  }

  if (!body.spec || typeof body.spec !== "string" || !body.spec.trim()) {
    return NextResponse.json({ error: "Missing spec" }, { status: 400 })
  }
  if (body.spec.length > 25 * 1024 * 1024) {
    return NextResponse.json({ error: "Spec too large (max 25MB)" }, { status: 413 })
  }

  const client = body.client ?? "fetch"
  const mode = (body.mode ?? "single") as CodegenMode
  if (!CODEGEN_MODES.includes(mode)) {
    return NextResponse.json({ error: `Unsupported mode: ${mode}` }, { status: 400 })
  }
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "swaggerflow-codegen-"))
  const specExt = detectFormat(body.spec)
  const specPath = path.join(tmpRoot, `spec.${specExt}`)
  const outPath = path.join(tmpRoot, "generated")

  try {
    fs.writeFileSync(specPath, body.spec, "utf8")

    const output: Record<string, unknown> = {
      target: outPath,
      client,
      mode,
      prettier: false,
      baseUrl: body.baseUrl?.trim() || undefined,
    }
    if (body.mock) {
      output.mock = true
    }
    if (client === "react-query") {
      output.reactQueryOptions = { mutationOptions: false, queryOptions: false }
    }
    if (client === "mcp") {
      output.mcp = { name: body.packageName?.trim() || "api" }
    }
    if (body.httpClient) {
      output.httpClient = body.httpClient
    }

    await generate({
      input: { target: specPath },
      output,
    } as unknown as Parameters<typeof generate>[0])

    const files: GeneratedFile[] = []
    walk(outPath, outPath, files)
    files.sort((a, b) => a.path.localeCompare(b.path))

    if (files.length === 0) {
      return NextResponse.json(
        { error: "Orval did not produce any files for this configuration" },
        { status: 422 },
      )
    }

    const packageName = body.packageName?.trim() || "api"
    return NextResponse.json({
      files,
      client,
      mode,
      packageName,
      project: { root: specExt === "json" ? "spec.json" : "spec.yaml" },
    })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    return NextResponse.json(
      { error: `Code generation failed: ${message}` },
      { status: 500 },
    )
  } finally {
    try {
      fs.rmSync(tmpRoot, { recursive: true, force: true })
    } catch {
      // best-effort cleanup
    }
  }
}
