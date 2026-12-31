const PROJECTS_STORAGE_KEY = 'scopeora_projects_v1'
const ACTIVE_PROJECT_KEY = 'scopeora_active_project_v1'

function getStorage() {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage
  }
  if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
    return globalThis.localStorage
  }
  return null
}

function normalizeProjectRecord(project) {
  if (!project || typeof project !== 'object') return project
  return {
    ...project,
    mismatchReviews:
      project.mismatchReviews && typeof project.mismatchReviews === 'object'
        ? project.mismatchReviews
        : {},
    briefState:
      project.briefState && typeof project.briefState === 'object'
        ? project.briefState
        : null,
    deliverablesChecklist: Array.isArray(project.deliverablesChecklist)
      ? project.deliverablesChecklist
      : [],
  }
}

export function loadProjects() {
  try {
    const storage = getStorage()
    if (!storage) return []
    const raw = storage.getItem(PROJECTS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.map(normalizeProjectRecord) : []
  } catch {
    return []
  }
}

export function saveProjects(projects) {
  const storage = getStorage()
  if (!storage) return
  storage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects))
}

export function loadActiveProjectId() {
  try {
    const storage = getStorage()
    return storage ? storage.getItem(ACTIVE_PROJECT_KEY) || null : null
  } catch {
    return null
  }
}

export function saveActiveProjectId(projectId) {
  const storage = getStorage()
  if (!storage) return
  if (!projectId) {
    storage.removeItem(ACTIVE_PROJECT_KEY)
    return
  }
  storage.setItem(ACTIVE_PROJECT_KEY, projectId)
}

export function createProjectRecord({
  title,
  clientName,
  estimatedBudget,
  targetTimeline,
  clientMessages,
  developerNotes,
  assumptions = [],
}) {
  const now = new Date().toISOString()
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `proj_${Date.now()}`

  return {
    id,
    title: title.trim(),
    clientName: (clientName || '').trim() || 'Unspecified Client',
    estimatedBudget: (estimatedBudget || '').trim(),
    targetTimeline: (targetTimeline || '').trim(),
    clientMessages: clientMessages.trim(),
    developerNotes: (developerNotes || '').trim(),
    assumptions: assumptions
      .map((item) => item.trim())
      .filter(Boolean)
      .map((text, index) => ({
        id: `asm_${index + 1}`,
        text,
      })),
    mismatchReviews: {},
    briefState: null,
    deliverablesChecklist: [],
    status: 'draft',
    analysisState: 'pending_phase_2',
    createdAt: now,
    updatedAt: now,
  }
}
