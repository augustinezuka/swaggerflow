import { load as yamlLoad } from "js-yaml"
import type {
  HttpMethod,
  ParsedEndpoint,
  ParsedParameter,
  ParsedResponse,
  ParsedSchema,
  ParsedSchemaProperty,
  ParsedSecurityScheme,
  ParsedSpec,
  Relation,
} from "./types"

/* eslint-disable @typescript-eslint/no-explicit-any */

const METHODS: HttpMethod[] = ["get", "post", "put", "patch", "delete", "head", "options"]

export function parseRawSpec(rawText: string): { doc: any; format: "json" | "yaml" } {
  const trimmed = rawText.trim()
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    return { doc: JSON.parse(trimmed), format: "json" }
  }
  return { doc: yamlLoad(trimmed), format: "yaml" }
}

function refName(ref: string | undefined): string | undefined {
  if (!ref) return undefined
  const parts = ref.split("/")
  return parts[parts.length - 1]
}

function collectRefs(obj: any, acc: Set<string>, depth = 0): void {
  if (!obj || typeof obj !== "object" || depth > 20) return
  if (typeof obj.$ref === "string") {
    const name = refName(obj.$ref)
    if (name) acc.add(name)
  }
  for (const key of Object.keys(obj)) {
    const val = obj[key]
    if (val && typeof val === "object") collectRefs(val, acc, depth + 1)
  }
}

function schemaTypeLabel(schema: any): string {
  if (!schema) return "unknown"
  if (schema.$ref) return refName(schema.$ref) ?? "ref"
  if (schema.type === "array") {
    const items = schema.items
    if (items?.$ref) return `${refName(items.$ref)}[]`
    return `${items?.type ?? "any"}[]`
  }
  if (schema.enum) return "enum"
  if (schema.allOf) return "allOf"
  if (schema.oneOf) return "oneOf"
  if (schema.anyOf) return "anyOf"
  return schema.type ?? "object"
}

function extractSchemaFromContent(content: any): { ref?: string; contentType?: string } {
  if (!content || typeof content !== "object") return {}
  const types = Object.keys(content)
  if (types.length === 0) return {}
  const preferred =
    types.find((t) => t.includes("json")) ?? types.find((t) => t.includes("form")) ?? types[0]
  const media = content[preferred]
  const schema = media?.schema
  if (!schema) return { contentType: preferred }
  let ref = refName(schema.$ref)
  if (!ref && schema.type === "array" && schema.items?.$ref) {
    ref = refName(schema.items.$ref)
  }
  if (!ref) {
    // dig into allOf / properties.data etc.
    const refs = new Set<string>()
    collectRefs(schema, refs)
    ref = refs.values().next().value
  }
  return { ref, contentType: preferred }
}

function parseParameters(params: any[], doc: any): ParsedParameter[] {
  if (!Array.isArray(params)) return []
  return params
    .map((p) => {
      let param = p
      if (p?.$ref) {
        const name = refName(p.$ref)
        param =
          doc?.components?.parameters?.[name ?? ""] ?? doc?.parameters?.[name ?? ""] ?? p
      }
      if (!param?.name) return null
      return {
        name: param.name,
        in: param.in ?? "query",
        required: Boolean(param.required),
        type: schemaTypeLabel(param.schema ?? param),
        description: param.description,
      }
    })
    .filter(Boolean) as ParsedParameter[]
}

const PAGINATION_HINTS = ["page", "limit", "offset", "cursor", "per_page", "pagesize", "page_size", "skip", "take"]

function parseEndpoints(doc: any): ParsedEndpoint[] {
  const endpoints: ParsedEndpoint[] = []
  const paths = doc?.paths ?? {}
  const globalSecurity: any[] = Array.isArray(doc?.security) ? doc.security : []

  for (const path of Object.keys(paths)) {
    const pathItem = paths[path]
    if (!pathItem || typeof pathItem !== "object") continue
    const sharedParams = parseParameters(pathItem.parameters ?? [], doc)

    for (const method of METHODS) {
      const op = pathItem[method]
      if (!op || typeof op !== "object") continue

      const opSecurity: any[] = Array.isArray(op.security) ? op.security : globalSecurity
      const securitySchemes = opSecurity.flatMap((s: any) => Object.keys(s ?? {}))
      const requiresAuth = opSecurity.length > 0 && securitySchemes.length > 0

      const parameters = [...sharedParams, ...parseParameters(op.parameters ?? [], doc)]

      // Request body (OAS3) or body param (Swagger 2)
      let requestSchemaRef: string | undefined
      let requestContentType: string | undefined
      if (op.requestBody) {
        let rb = op.requestBody
        if (rb.$ref) rb = doc?.components?.requestBodies?.[refName(rb.$ref) ?? ""] ?? rb
        const extracted = extractSchemaFromContent(rb?.content)
        requestSchemaRef = extracted.ref
        requestContentType = extracted.contentType
      } else {
        const bodyParam = (op.parameters ?? []).find((p: any) => p?.in === "body")
        if (bodyParam?.schema) {
          requestSchemaRef =
            refName(bodyParam.schema.$ref) ?? refName(bodyParam.schema.items?.$ref)
        }
      }

      // Responses
      const responses: ParsedResponse[] = []
      const responseSchemaRefs: string[] = []
      for (const status of Object.keys(op.responses ?? {})) {
        let resp = op.responses[status]
        if (resp?.$ref) resp = doc?.components?.responses?.[refName(resp.$ref) ?? ""] ?? resp
        const isError = /^[45]/.test(status)
        let schemaRef: string | undefined
        if (resp?.content) {
          schemaRef = extractSchemaFromContent(resp.content).ref
        } else if (resp?.schema) {
          schemaRef = refName(resp.schema.$ref) ?? refName(resp.schema.items?.$ref)
        }
        if (schemaRef && !isError && !responseSchemaRefs.includes(schemaRef)) {
          responseSchemaRefs.push(schemaRef)
        }
        responses.push({ status, description: resp?.description, schemaRef, isError })
      }

      const paramNames = parameters.map((p) => p.name.toLowerCase())
      const hasPagination = method === "get" && PAGINATION_HINTS.some((h) => paramNames.includes(h))
      const pathParams = (path.match(/\{([^}]+)\}/g) ?? []).map((m) => m.slice(1, -1))

      endpoints.push({
        id: `ep:${method.toUpperCase()} ${path}`,
        path,
        method,
        operationId: op.operationId,
        summary: op.summary,
        description: op.description,
        tags: Array.isArray(op.tags) ? op.tags : [],
        deprecated: Boolean(op.deprecated),
        requiresAuth,
        securitySchemes,
        parameters,
        requestSchemaRef,
        requestContentType,
        responses,
        responseSchemaRefs,
        errorResponses: responses.filter((r) => r.isError),
        hasPagination,
        pathParams,
      })
    }
  }
  return endpoints
}

function parseSchemaProperties(schema: any): ParsedSchemaProperty[] {
  const props: ParsedSchemaProperty[] = []
  const required: string[] = Array.isArray(schema?.required) ? schema.required : []
  const source = schema?.properties ?? {}
  for (const name of Object.keys(source)) {
    const p = source[name]
    if (!p) continue
    props.push({
      name,
      type: schemaTypeLabel(p),
      required: required.includes(name),
      nullable: Boolean(p.nullable) || (Array.isArray(p.type) && p.type.includes("null")),
      enum: Array.isArray(p.enum) ? p.enum.map(String) : undefined,
      ref: refName(p.$ref),
      itemsRef: p.type === "array" ? refName(p.items?.$ref) : undefined,
      description: p.description,
      format: p.format,
    })
  }
  return props
}

function parseSchemas(doc: any): ParsedSchema[] {
  const source = doc?.components?.schemas ?? doc?.definitions ?? {}
  const schemas: ParsedSchema[] = []

  for (const name of Object.keys(source)) {
    const raw = source[name]
    if (!raw || typeof raw !== "object") continue

    let composition: ParsedSchema["composition"]
    let compositionRefs: string[] | undefined
    let merged = raw
    for (const key of ["allOf", "oneOf", "anyOf"] as const) {
      if (Array.isArray(raw[key])) {
        composition = key
        compositionRefs = raw[key].map((s: any) => refName(s.$ref)).filter(Boolean) as string[]
        if (key === "allOf") {
          // merge inline props from allOf members
          merged = { ...raw, properties: {}, required: [] }
          for (const member of raw[key]) {
            if (member?.properties) Object.assign(merged.properties, member.properties)
            if (Array.isArray(member?.required)) merged.required.push(...member.required)
          }
        }
        break
      }
    }

    const refs = new Set<string>()
    collectRefs(raw, refs)
    refs.delete(name)

    schemas.push({
      id: `sc:${name}`,
      name,
      type: raw.type ?? (composition ? composition : "object"),
      description: raw.description,
      properties: parseSchemaProperties(merged),
      requiredFields: Array.isArray(merged.required) ? merged.required : [],
      refs: [...refs],
      composition,
      compositionRefs,
      usedByEndpoints: [],
      usedBySchemas: [],
      example: raw.example ?? raw.examples,
      enumValues: Array.isArray(raw.enum) ? raw.enum.map(String) : undefined,
    })
  }
  return schemas
}

function parseSecuritySchemes(doc: any): ParsedSecurityScheme[] {
  const source = doc?.components?.securitySchemes ?? doc?.securityDefinitions ?? {}
  return Object.keys(source).map((name) => {
    const s = source[name] ?? {}
    return {
      id: `auth:${name}`,
      name,
      type: s.type ?? "unknown",
      scheme: s.scheme,
      bearerFormat: s.bearerFormat,
      in: s.in,
      headerName: s.type === "apiKey" ? s.name : undefined,
      flows: s.flows ? Object.keys(s.flows) : undefined,
      description: s.description,
      usedByEndpoints: [],
    }
  })
}

function buildRelations(spec: Omit<ParsedSpec, "relations">): Relation[] {
  const relations: Relation[] = []
  const seen = new Set<string>()
  const schemaByName = new Map(spec.schemas.map((s) => [s.name, s]))

  const add = (source: string, target: string, kind: Relation["kind"], label?: string) => {
    const id = `${kind}|${source}|${target}`
    if (seen.has(id) || source === target) return
    seen.add(id)
    relations.push({ id, source, target, kind, label })
  }

  for (const ep of spec.endpoints) {
    // request body: endpoint -> schema
    if (ep.requestSchemaRef && schemaByName.has(ep.requestSchemaRef)) {
      add(ep.id, `sc:${ep.requestSchemaRef}`, "request", "request")
      schemaByName.get(ep.requestSchemaRef)!.usedByEndpoints.push(ep.id)
    }
    // responses: schema -> endpoint would be backwards; endpoint -> schema
    for (const ref of ep.responseSchemaRefs) {
      if (schemaByName.has(ref)) {
        add(ep.id, `sc:${ref}`, "response", "response")
        schemaByName.get(ref)!.usedByEndpoints.push(ep.id)
      }
    }
    // errors
    for (const err of ep.errorResponses) {
      if (err.schemaRef && schemaByName.has(err.schemaRef)) {
        add(ep.id, `sc:${err.schemaRef}`, "error", err.status)
        schemaByName.get(err.schemaRef)!.usedByEndpoints.push(ep.id)
      }
    }
    // auth: security scheme -> endpoint
    for (const schemeName of ep.securitySchemes) {
      const scheme = spec.securitySchemes.find((s) => s.name === schemeName)
      if (scheme) {
        add(scheme.id, ep.id, "auth", "secures")
        scheme.usedByEndpoints.push(ep.id)
      }
    }
  }

  // schema -> schema references
  for (const schema of spec.schemas) {
    for (const ref of schema.refs) {
      if (schemaByName.has(ref)) {
        add(schema.id, `sc:${ref}`, "schema-ref", "ref")
        schemaByName.get(ref)!.usedBySchemas.push(schema.name)
      }
    }
  }

  // endpoint -> endpoint dependencies (heuristic):
  // POST /resources creates what GET /resources/{id} reads
  const byResource = new Map<string, typeof spec.endpoints>()
  for (const ep of spec.endpoints) {
    const base = ep.path.replace(/\/\{[^}]+\}.*$/, "")
    if (!byResource.has(base)) byResource.set(base, [])
    byResource.get(base)!.push(ep)
  }
  for (const group of byResource.values()) {
    const creator = group.find((e) => e.method === "post" && !e.path.includes("{"))
    if (!creator) continue
    for (const ep of group) {
      if (ep === creator) continue
      if (["get", "put", "patch", "delete"].includes(ep.method) && ep.path.includes("{")) {
        add(creator.id, ep.id, "dependency", "creates for")
      }
    }
  }

  return relations
}

export function parseOpenApiDocument(doc: any): ParsedSpec {
  if (!doc || typeof doc !== "object") {
    throw new Error("Invalid specification: document is not an object")
  }
  if (!doc.openapi && !doc.swagger) {
    throw new Error("Not an OpenAPI/Swagger document (missing 'openapi' or 'swagger' field)")
  }

  const endpoints = parseEndpoints(doc)
  const schemas = parseSchemas(doc)
  const securitySchemes = parseSecuritySchemes(doc)

  const tagCounts = new Map<string, number>()
  for (const ep of endpoints) {
    for (const tag of ep.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1)
  }
  const declaredTags: any[] = Array.isArray(doc.tags) ? doc.tags : []
  const tagNames = new Set([...tagCounts.keys(), ...declaredTags.map((t) => t?.name).filter(Boolean)])
  const tags = [...tagNames].map((name) => ({
    name,
    description: declaredTags.find((t) => t?.name === name)?.description,
    endpointCount: tagCounts.get(name) ?? 0,
  }))

  const partial = {
    info: {
      title: doc.info?.title ?? "Untitled API",
      version: doc.info?.version ?? "0.0.0",
      description: doc.info?.description,
      openapiVersion: doc.openapi ?? doc.swagger ?? "unknown",
    },
    servers: Array.isArray(doc.servers)
      ? doc.servers.map((s: any) => ({ url: s?.url ?? "", description: s?.description }))
      : doc.host
        ? [{ url: `${(doc.schemes?.[0] ?? "https")}://${doc.host}${doc.basePath ?? ""}` }]
        : [],
    tags,
    endpoints,
    schemas,
    securitySchemes,
  }

  const relations = buildRelations(partial)
  return { ...partial, relations }
}

export function parseSpecText(rawText: string): { spec: ParsedSpec; format: "json" | "yaml" } {
  const { doc, format } = parseRawSpec(rawText)
  return { spec: parseOpenApiDocument(doc), format }
}
