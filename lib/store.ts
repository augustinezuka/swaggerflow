"use client"

import { create } from "zustand"
import { analyzeSpec } from "./openapi/analyze"
import { parseSpecText } from "./openapi/parse"
import type { LayoutMode } from "./openapi/layouts"
import type { SwaggerFlowProject } from "./openapi/types"

export interface MethodFilters {
  get: boolean
  post: boolean
  put: boolean
  patch: boolean
  delete: boolean
}

export interface NodeFilters {
  methods: MethodFilters
  showPublic: boolean
  showProtected: boolean
  showDeprecated: boolean
  showSchemas: boolean
  showAuth: boolean
  showInfra: boolean
  tags: string[] // empty = all
}

export const DEFAULT_FILTERS: NodeFilters = {
  methods: { get: true, post: true, put: true, patch: true, delete: true },
  showPublic: true,
  showProtected: true,
  showDeprecated: true,
  showSchemas: true,
  showAuth: true,
  showInfra: true,
  tags: [],
}

export interface RecentProject {
  id: string
  name: string
  createdAt: number
  endpointCount: number
  schemaCount: number
  rawText: string
}

type ViewMode = "canvas" | "dashboard" | "flows"

interface SwaggerFlowState {
  project: SwaggerFlowProject | null
  view: ViewMode
  layoutMode: LayoutMode
  selectedNodeId: string | null
  searchQuery: string
  filters: NodeFilters
  activeFlowId: string | null
  snapToGrid: boolean
  showGrid: boolean
  nodesLocked: boolean

  loadFromText: (rawText: string, name?: string) => SwaggerFlowProject
  clearProject: () => void
  setView: (view: ViewMode) => void
  setLayoutMode: (mode: LayoutMode) => void
  setSelectedNodeId: (id: string | null) => void
  setSearchQuery: (q: string) => void
  setFilters: (f: Partial<NodeFilters>) => void
  resetFilters: () => void
  setActiveFlowId: (id: string | null) => void
  toggleSnapToGrid: () => void
  toggleShowGrid: () => void
  toggleNodesLocked: () => void
}

const RECENTS_KEY = "swaggerflow:recents"
const SESSION_KEY = "swaggerflow:current"

export function getRecents(): RecentProject[] {
  if (typeof window === "undefined") return []
  try {
    return JSON.parse(localStorage.getItem(RECENTS_KEY) ?? "[]")
  } catch {
    return []
  }
}

function saveRecent(project: SwaggerFlowProject): void {
  try {
    const recents = getRecents().filter((r) => r.name !== project.name)
    recents.unshift({
      id: project.id,
      name: project.name,
      createdAt: project.createdAt,
      endpointCount: project.spec.endpoints.length,
      schemaCount: project.spec.schemas.length,
      rawText: project.rawText,
    })
    localStorage.setItem(RECENTS_KEY, JSON.stringify(recents.slice(0, 8)))
  } catch {
    // storage may be full for very large specs; ignore
  }
}

export function loadSessionSpec(): string | null {
  if (typeof window === "undefined") return null
  try {
    return sessionStorage.getItem(SESSION_KEY)
  } catch {
    return null
  }
}

export const useSwaggerFlow = create<SwaggerFlowState>((set) => ({
  project: null,
  view: "canvas",
  layoutMode: "layered",
  selectedNodeId: null,
  searchQuery: "",
  filters: DEFAULT_FILTERS,
  activeFlowId: null,
  snapToGrid: false,
  showGrid: true,
  nodesLocked: false,

  loadFromText: (rawText, name) => {
    const { spec, format } = parseSpecText(rawText)
    const analysis = analyzeSpec(spec)
    const project: SwaggerFlowProject = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: name ?? spec.info.title,
      createdAt: Date.now(),
      rawText,
      format,
      spec,
      analysis,
    }
    try {
      sessionStorage.setItem(SESSION_KEY, rawText)
    } catch {
      // ignore quota errors
    }
    saveRecent(project)
    set({
      project,
      view: "canvas",
      selectedNodeId: null,
      searchQuery: "",
      filters: DEFAULT_FILTERS,
      activeFlowId: null,
      layoutMode: "layered",
    })
    return project
  },

  clearProject: () => {
    try {
      sessionStorage.removeItem(SESSION_KEY)
    } catch {
      // ignore
    }
    set({ project: null, selectedNodeId: null, searchQuery: "", activeFlowId: null })
  },

  setView: (view) => set({ view }),
  setLayoutMode: (layoutMode) => set({ layoutMode }),
  setSelectedNodeId: (selectedNodeId) => set({ selectedNodeId }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setFilters: (f) => set((s) => ({ filters: { ...s.filters, ...f } })),
  resetFilters: () => set({ filters: DEFAULT_FILTERS }),
  setActiveFlowId: (activeFlowId) => set({ activeFlowId }),
  toggleSnapToGrid: () => set((s) => ({ snapToGrid: !s.snapToGrid })),
  toggleShowGrid: () => set((s) => ({ showGrid: !s.showGrid })),
  toggleNodesLocked: () => set((s) => ({ nodesLocked: !s.nodesLocked })),
}))
