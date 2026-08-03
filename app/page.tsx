import { FlaskConical, GitBranch, Layers, Network, ScanSearch, ShieldCheck, Wand2, Workflow } from "lucide-react"
import Link from "next/link"
import { SpecUploader } from "@/components/home/spec-uploader"
import { ThemeControls } from "@/components/theme/theme-controls"

const FEATURES = [
  {
    icon: Network,
    title: "Automatic relationship detection",
    description: "Request bodies, responses, shared identifiers, and schema references become arrows — no configuration.",
    color: "text-node-endpoint",
  },
  {
    icon: ShieldCheck,
    title: "Authentication mapping",
    description: "See exactly which endpoints are protected, by which scheme, and how tokens flow through the system.",
    color: "text-node-auth",
  },
  {
    icon: Layers,
    title: "Schema intelligence",
    description: "allOf, oneOf, anyOf composition, reuse analysis, and implied database entities — surfaced instantly.",
    color: "text-node-schema",
  },
  {
    icon: Workflow,
    title: "Flow explorer",
    description: "Auth, CRUD, payment, upload, and notification flows extracted and rendered as focused graphs.",
    color: "text-node-queue",
  },
  {
    icon: ScanSearch,
    title: "Architecture scoring",
    description: "Documentation quality, security coverage, schema reuse, and consistency scored out of the box.",
    color: "text-node-cache",
  },
  {
    icon: GitBranch,
    title: "Ten layout engines",
    description: "Layered, tree, circular, force-directed, swimlane, domain-driven and more — switch instantly.",
    color: "text-node-database",
  },
  {
    icon: FlaskConical,
    title: "Manual API tester",
    description: "Send real requests with pre-filled parameters, credentials, and schema-generated bodies — for REST, GraphQL, raw HTTP, and WebSocket.",
    color: "text-node-cache",
  },
  {
    icon: Wand2,
    title: "Orval code generation",
    description: "Generate typed clients and hooks for fetch, axios, React/Vue/Svelte/Solid Query, SWR, Angular, Zod, Hono, and MCP — plus runnable auto-test suites.",
    color: "text-node-queue",
  },
]

export default function HomePage() {
  return (
    <main className="blueprint-surface min-h-dvh">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary/15 text-primary">
            <Network className="size-4.5" aria-hidden />
          </div>
          <span className="text-sm font-semibold tracking-tight text-foreground">SwaggerFlow</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeControls />
          <a
            href="https://spec.openapis.org/oas/latest.html"
            target="_blank"
            rel="noreferrer"
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            OpenAPI 3.x & Swagger 2.0
          </a>
        </div>
      </header>

      <section className="mx-auto flex max-w-6xl flex-col items-center px-6 pb-20 pt-14 md:pt-20">
        <div className="mb-6 flex items-center gap-2 rounded-full border border-border bg-card/60 px-3.5 py-1.5 backdrop-blur">
          <span className="size-1.5 rounded-full bg-node-schema" aria-hidden />
          <span className="text-xs text-muted-foreground">Instant architecture analysis — zero configuration</span>
        </div>

        <h1 className="max-w-3xl text-balance text-center text-4xl font-semibold leading-tight tracking-tight text-foreground md:text-6xl">
          See the architecture hiding inside your OpenAPI spec
        </h1>
        <p className="mt-5 max-w-xl text-pretty text-center text-base leading-relaxed text-muted-foreground">
          SwaggerFlow turns any Swagger or OpenAPI specification into an interactive architecture
          diagram — endpoints, schemas, auth flows, entities, and inferred infrastructure, all
          connected on an infinite canvas.
        </p>

        <div className="mt-10 flex w-full justify-center">
          <SpecUploader />
        </div>
      </section>

      <section aria-label="Features" className="mx-auto max-w-6xl px-6 pb-24">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((feature) => (
            <div
              key={feature.title}
              className="rounded-xl border border-border bg-card/50 p-5 backdrop-blur transition-colors hover:border-primary/30"
            >
              <feature.icon className={`size-5 ${feature.color}`} aria-hidden />
              <h2 className="mt-3 text-sm font-semibold text-foreground">{feature.title}</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      <section aria-label="Developer tools" className="mx-auto max-w-6xl px-6 pb-24">
        <div className="mb-6 flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-node-queue" aria-hidden />
          <h2 className="text-sm font-semibold text-foreground">From diagram to shipped code</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Link
            href="/tester"
            className="group rounded-xl border border-border bg-card/50 p-5 backdrop-blur transition-colors hover:border-primary/30"
          >
            <FlaskConical className="size-5 text-node-cache" aria-hidden />
            <h3 className="mt-3 text-sm font-semibold text-foreground">API Tester</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Test endpoints live — path &amp; query params, headers, auth schemes, schema-generated bodies,
              GraphQL, raw HTTP and WebSocket, request history &amp; saved requests, and one-click smoke tests.
            </p>
            <span className="mt-3 inline-block text-xs text-primary group-hover:underline">Open the tester →</span>
          </Link>
          <Link
            href="/codegen"
            className="group rounded-xl border border-border bg-card/50 p-5 backdrop-blur transition-colors hover:border-primary/30"
          >
            <Wand2 className="size-5 text-node-queue" aria-hidden />
            <h3 className="mt-3 text-sm font-semibold text-foreground">Code Generator</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              Generate type-safe clients and hooks with Orval under the hood — fetch, axios, React/Vue/Svelte/Solid
              Query, SWR, Angular, Zod, Hono servers, and MCP — plus runnable auto-test suites and reproducible configs.
            </p>
            <span className="mt-3 inline-block text-xs text-primary group-hover:underline">Generate code →</span>
          </Link>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <p className="text-xs text-muted-foreground">SwaggerFlow — OpenAPI Architecture Visualizer</p>
          <p className="font-mono text-xs text-muted-foreground">specs stay in your browser</p>
        </div>
      </footer>
    </main>
  )
}
