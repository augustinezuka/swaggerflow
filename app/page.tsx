import { GitBranch, Layers, Network, ScanSearch, ShieldCheck, Workflow } from "lucide-react"
import { SpecUploader } from "@/components/home/spec-uploader"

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
        <a
          href="https://spec.openapis.org/oas/latest.html"
          target="_blank"
          rel="noreferrer"
          className="text-xs text-muted-foreground transition-colors hover:text-foreground"
        >
          OpenAPI 3.x & Swagger 2.0
        </a>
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

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-6">
          <p className="text-xs text-muted-foreground">SwaggerFlow — OpenAPI Architecture Visualizer</p>
          <p className="font-mono text-xs text-muted-foreground">specs stay in your browser</p>
        </div>
      </footer>
    </main>
  )
}
