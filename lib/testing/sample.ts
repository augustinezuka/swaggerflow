import type { ParsedParameter, ParsedSchema, ParsedSchemaProperty } from "@/lib/openapi/types"

// Deterministic sample payload generation so the tester can prefill request
// bodies and parameters from the spec's schemas.

const LOREM = "sample"

export function sampleForProperty(
  prop: ParsedSchemaProperty,
  schemas: ParsedSchema[],
  depth = 0,
): unknown {
  if (depth > 4) return null
  if (prop.enum?.length) return prop.enum[0]

  const schemaByName = new Map(schemas.map((s) => [s.name, s]))
  if (prop.ref) {
    const ref = schemaByName.get(prop.ref)
    return ref ? sampleForSchema(ref, schemas, depth + 1) : null
  }
  const type = (prop.type ?? "").toLowerCase()

  if (type.endsWith("[]")) {
    const itemRef = prop.itemsRef
    const item = itemRef ? schemaByName.get(itemRef) : undefined
    return [item ? sampleForSchema(item, schemas, depth + 1) : sampleScalar(type.replace("[]", ""), prop.format)]
  }

  return sampleScalar(type, prop.format)
}

function sampleScalar(type: string, format?: string): unknown {
  switch (type) {
    case "string":
      if (format === "date-time") return new Date().toISOString()
      if (format === "date") return new Date().toISOString().slice(0, 10)
      if (format === "email") return "user@example.com"
      if (format === "uuid") return "00000000-0000-4000-8000-000000000000"
      if (format === "uri" || format === "url") return "https://example.com"
      if (format === "binary") return "(binary data)"
      return LOREM
    case "integer":
    case "int":
      return 1
    case "number":
    case "float":
    case "double":
      return 1.5
    case "boolean":
    case "bool":
      return true
    case "array":
      return []
    case "object":
      return {}
    case "null":
      return null
    default:
      return LOREM
  }
}

export function sampleForSchema(schema: ParsedSchema, schemas: ParsedSchema[], depth = 0): unknown {
  if (depth > 4) return null
  if (schema.enumValues?.length) return schema.enumValues[0]
  if (schema.composition === "allOf" && schema.compositionRefs?.length) {
    const schemaByName = new Map(schemas.map((s) => [s.name, s]))
    const merged: Record<string, unknown> = {}
    for (const ref of schema.compositionRefs) {
      const child = schemaByName.get(ref)
      if (child) Object.assign(merged, sampleForSchema(child, schemas, depth + 1) ?? {})
    }
    return Object.keys(merged).length ? merged : {}
  }
  if (schema.properties.length === 0) {
    if (schema.type === "array") return []
    return null
  }

  const out: Record<string, unknown> = {}
  for (const prop of schema.properties) {
    const value = sampleForProperty(prop, schemas, depth + 1)
    if (prop.required || value !== null) out[prop.name] = value
  }
  return out
}

export function sampleForParameter(param: ParsedParameter, schemas: ParsedSchema[]): string {
  const type = param.type.toLowerCase()
  if (type.endsWith("[]")) return ""
  switch (type) {
    case "integer":
      return "1"
    case "number":
      return "1.5"
    case "boolean":
      return "true"
    case "string":
      if (param.name.toLowerCase().includes("id")) return "1"
      if (param.name.toLowerCase().includes("page")) return "1"
      if (param.name.toLowerCase().includes("limit")) return "20"
      return "sample"
    default:
      return ""
  }
}

export function findSchemaByName(schemas: ParsedSchema[], name: string | undefined): ParsedSchema | undefined {
  if (!name) return undefined
  return schemas.find((s) => s.name === name)
}

export function resolveSampleFromRef(
  schemaRef: string | undefined,
  schemas: ParsedSchema[],
): string {
  if (!schemaRef) return ""
  const schema = findSchemaByName(schemas, schemaRef)
  if (!schema) return ""
  const value = sampleForSchema(schema, schemas)
  return value === undefined ? "" : JSON.stringify(value, null, 2)
}

export function resolveSampleForContentType(
  contentType: string | undefined,
  schemaRef: string | undefined,
  schemas: ParsedSchema[],
): string {
  const isForm = contentType?.includes("form-urlencoded") || contentType?.includes("multipart")
  if (isForm) {
    const schema = findSchemaByName(schemas, schemaRef)
    if (!schema) return ""
    const record = Object.fromEntries(
      schema.properties.map((p) => [p.name, sampleForProperty(p, schemas)] as const),
    )
    return JSON.stringify(record, null, 2)
  }
  return resolveSampleFromRef(schemaRef, schemas)
}
