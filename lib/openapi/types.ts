// Core domain types for SwaggerFlow's parsed OpenAPI model

export type HttpMethod = "get" | "post" | "put" | "patch" | "delete" | "head" | "options"

export interface ParsedParameter {
  name: string
  in: string
  required: boolean
  type: string
  description?: string
}

export interface ParsedResponse {
  status: string
  description?: string
  schemaRef?: string // schema name if resolvable
  isError: boolean
}

export interface ParsedEndpoint {
  id: string
  path: string
  method: HttpMethod
  operationId?: string
  summary?: string
  description?: string
  tags: string[]
  deprecated: boolean
  requiresAuth: boolean
  securitySchemes: string[]
  parameters: ParsedParameter[]
  requestSchemaRef?: string
  requestContentType?: string
  responses: ParsedResponse[]
  responseSchemaRefs: string[]
  errorResponses: ParsedResponse[]
  hasPagination: boolean
  pathParams: string[]
}

export interface ParsedSchemaProperty {
  name: string
  type: string
  required: boolean
  nullable: boolean
  enum?: string[]
  ref?: string // referenced schema name
  itemsRef?: string // for arrays of $ref
  description?: string
  format?: string
}

export interface ParsedSchema {
  id: string
  name: string
  type: string
  description?: string
  properties: ParsedSchemaProperty[]
  requiredFields: string[]
  refs: string[] // all referenced schema names
  composition?: "allOf" | "oneOf" | "anyOf"
  compositionRefs?: string[]
  usedByEndpoints: string[] // endpoint ids
  usedBySchemas: string[] // schema names
  example?: unknown
  enumValues?: string[]
}

export interface ParsedSecurityScheme {
  id: string
  name: string
  type: string // apiKey | http | oauth2 | openIdConnect
  scheme?: string // bearer | basic
  bearerFormat?: string
  in?: string
  headerName?: string // for apiKey: the actual header/query name
  flows?: string[]
  description?: string
  usedByEndpoints: string[]
}

export interface ParsedServer {
  url: string
  description?: string
}

export interface ParsedTag {
  name: string
  description?: string
  endpointCount: number
}

export interface InferredEntity {
  name: string
  confidence: number
  sourceSchemas: string[]
  sourceEndpoints: string[]
  crud: { create: boolean; read: boolean; update: boolean; delete: boolean; list: boolean }
}

export interface InferredInfra {
  name: string
  kind: "database" | "cache" | "queue" | "storage" | "external" | "other"
  reason: string
  confidence: number
}

export interface Recommendation {
  severity: "info" | "warning" | "critical"
  title: string
  detail: string
  targets: string[]
}

export interface ComplexityScores {
  architectureScore: number
  documentationQuality: number
  endpointConsistency: number
  schemaReuse: number
  securityCoverage: number
  apiComplexity: number
}

export type RelationKind =
  | "request" // endpoint -> schema (request body)
  | "response" // endpoint -> schema (response)
  | "auth" // security scheme -> endpoint
  | "schema-ref" // schema -> schema
  | "dependency" // endpoint -> endpoint (inferred)
  | "database" // schema -> db entity
  | "error" // endpoint -> error schema
  | "external"
  | "cache"
  | "queue"

export interface Relation {
  id: string
  source: string
  target: string
  kind: RelationKind
  label?: string
}

export interface DetectedFlow {
  id: string
  name: string
  description: string
  nodeIds: string[]
  steps: { from: string; to: string; label: string }[]
}

export interface SpecInfo {
  title: string
  version: string
  description?: string
  openapiVersion: string
}

export interface ParsedSpec {
  info: SpecInfo
  servers: ParsedServer[]
  tags: ParsedTag[]
  endpoints: ParsedEndpoint[]
  schemas: ParsedSchema[]
  securitySchemes: ParsedSecurityScheme[]
  relations: Relation[]
}

export interface Analysis {
  businessSummary: string
  domain: string
  entities: InferredEntity[]
  infrastructure: InferredInfra[]
  scores: ComplexityScores
  recommendations: Recommendation[]
  flows: DetectedFlow[]
  authSummary: string[]
  workflows: string[]
}

export interface SwaggerFlowProject {
  id: string
  name: string
  createdAt: number
  rawText: string
  format: "json" | "yaml"
  spec: ParsedSpec
  analysis: Analysis
}
