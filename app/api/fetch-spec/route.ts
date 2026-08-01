import { NextResponse } from "next/server"

// Server-side proxy to fetch OpenAPI specs from URLs / GitHub without CORS issues.

function normalizeGitHubUrl(url: string): string {
  // github.com/owner/repo/blob/branch/path -> raw.githubusercontent.com/owner/repo/branch/path
  const match = url.match(/^https?:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/(.+)$/)
  if (match) {
    return `https://raw.githubusercontent.com/${match[1]}/${match[2]}/${match[3]}`
  }
  return url
}

export async function POST(request: Request) {
  try {
    const { url } = (await request.json()) as { url?: string }
    if (!url || typeof url !== "string") {
      return NextResponse.json({ error: "Missing url" }, { status: 400 })
    }

    let target: URL
    try {
      target = new URL(normalizeGitHubUrl(url.trim()))
    } catch {
      return NextResponse.json({ error: "Invalid URL" }, { status: 400 })
    }
    if (target.protocol !== "https:" && target.protocol !== "http:") {
      return NextResponse.json({ error: "Only http(s) URLs are supported" }, { status: 400 })
    }
    // Basic SSRF guard: block obvious internal targets
    const host = target.hostname
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith(".internal") ||
      host === "169.254.169.254"
    ) {
      return NextResponse.json({ error: "Internal hosts are not allowed" }, { status: 400 })
    }

    const response = await fetch(target.toString(), {
      headers: { Accept: "application/json, application/yaml, text/yaml, text/plain, */*" },
      signal: AbortSignal.timeout(15000),
      redirect: "follow",
    })

    if (!response.ok) {
      return NextResponse.json(
        { error: `Upstream returned ${response.status} ${response.statusText}` },
        { status: 502 },
      )
    }

    const contentLength = Number(response.headers.get("content-length") ?? "0")
    if (contentLength > 25 * 1024 * 1024) {
      return NextResponse.json({ error: "Spec too large (max 25MB)" }, { status: 413 })
    }

    const text = await response.text()
    if (text.length > 25 * 1024 * 1024) {
      return NextResponse.json({ error: "Spec too large (max 25MB)" }, { status: 413 })
    }

    return NextResponse.json({ content: text })
  } catch (error) {
    const message = error instanceof Error ? error.message : "Fetch failed"
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
