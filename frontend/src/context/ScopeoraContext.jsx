import { createContext, useCallback, useEffect, useMemo, useState } from 'react'
import { checkBackendHealth, recalculateProjectRisk } from '../services/api'
import {
  createProjectRecord,
  loadActiveProjectId,
  loadProjects,
  saveActiveProjectId,
  saveProjects,
} from '../utils/storage'

export const ScopeoraContext = createContext(null)

export function ScopeoraProvider({ children }) {
  const [projects, setProjects] = useState(() => loadProjects())
  const [activeProjectId, setActiveProjectIdState] = useState(() => {
    const savedId = loadActiveProjectId()
    const existing = loadProjects()
    if (savedId && existing.some((p) => p.id === savedId)) {
      return savedId
    }
    return existing[0]?.id || null
  })

  const [health, setHealth] = useState({
    status: 'checking',
    data: null,
    latencyMs: null,
    lastChecked: null,
    error: null,
  })

  const [riskSync, setRiskSync] = useState({
    loading: false,
    error: null,
  })

  const refreshHealth = useCallback(async () => {
    setHealth((prev) => ({ ...prev, status: 'checking', error: null }))
    const result = await checkBackendHealth()
    setHealth({
      status: result.ok ? 'connected' : 'disconnected',
      data: result.data,
      latencyMs: result.latencyMs,
      lastChecked: result.checkedAt,
      error: result.error,
    })
    return result
  }, [])

  useEffect(() => {
    refreshHealth()
  }, [refreshHealth])

  const setActiveProjectId = useCallback((projectId) => {
    setActiveProjectIdState(projectId)
    saveActiveProjectId(projectId)
  }, [])

  const createProject = useCallback(
    (input) => {
      const record = createProjectRecord(input)
      setProjects((prev) => {
        const next = [record, ...prev]
        saveProjects(next)
        return next
      })
      setActiveProjectId(record.id)
      return record
    },
    [setActiveProjectId]
  )

  const updateProject = useCallback((projectId, updatesOrUpdater) => {
    setProjects((prev) => {
      const next = prev.map((project) => {
        if (project.id !== projectId) return project
        const patch =
          typeof updatesOrUpdater === 'function'
            ? updatesOrUpdater(project)
            : updatesOrUpdater
        return {
          ...project,
          ...patch,
          // Never overwrite original clientMessages during analysis updates.
          clientMessages: project.clientMessages,
          updatedAt: new Date().toISOString(),
        }
      })
      saveProjects(next)
      return next
    })
  }, [])

  const recalculateQuestionsRisk = useCallback(
    async (projectId, nextQuestions, baseAnalysisOverride = null) => {
      updateProject(projectId, (project) => {
        const baseAnalysis = baseAnalysisOverride || project.analysis
        if (!baseAnalysis) return {}
        return {
          analysis: {
            ...baseAnalysis,
            clarification_questions: nextQuestions,
          },
        }
      })

      setRiskSync({ loading: true, error: null })
      const result = await recalculateProjectRisk(projectId, nextQuestions)
      if (!result.ok) {
        setRiskSync({ loading: false, error: result.detail })
        return result
      }

      const backendRisk = result.data
      const evaluatedById = new Map(
        (backendRisk.all_questions || []).map((q) => [q.id, q])
      )

      updateProject(projectId, (project) => {
        const currentAnalysis = baseAnalysisOverride || project.analysis
        if (!currentAnalysis) {
          return { riskSummary: backendRisk }
        }
        const mergedQuestions = (currentAnalysis.clarification_questions || []).map(
          (q) => {
            const evaluated = evaluatedById.get(q.id)
            if (!evaluated) return q
            return {
              ...q,
              expected_rework_hours: evaluated.expected_rework_hours,
              priority_level: evaluated.priority_level,
              is_open: evaluated.is_open,
            }
          }
        )
        return {
          analysis: {
            ...currentAnalysis,
            clarification_questions: mergedQuestions,
          },
          riskSummary: backendRisk,
        }
      })

      setRiskSync({ loading: false, error: null })
      return result
    },
    [updateProject]
  )

  const setQuestionMismatchReview = useCallback(
    (projectId, questionId, reviewed) => {
      if (!questionId) return
      updateProject(projectId, (project) => {
        const currentReviews = project.mismatchReviews || {}
        return {
          mismatchReviews: {
            ...currentReviews,
            [questionId]: {
              reviewed: Boolean(reviewed),
              reviewedAt: reviewed ? new Date().toISOString() : null,
            },
          },
        }
      })
    },
    [updateProject]
  )

  const saveProjectBrief = useCallback(
    (
      projectId,
      briefData,
      { hasManualEdits = false, source = 'backend', seedChecklist = false } = {}
    ) => {
      updateProject(projectId, (project) => {
        const currentChecklist = Array.isArray(project.deliverablesChecklist)
          ? project.deliverablesChecklist
          : []
        const nextChecklist =
          seedChecklist &&
          currentChecklist.length === 0 &&
          Array.isArray(briefData?.suggested_checklist)
            ? briefData.suggested_checklist
            : currentChecklist

        return {
          briefState: {
            data: briefData,
            hasManualEdits: Boolean(hasManualEdits),
            source,
            lastUpdatedAt: new Date().toISOString(),
          },
          deliverablesChecklist: nextChecklist,
        }
      })
    },
    [updateProject]
  )

  const updateProjectChecklist = useCallback(
    (projectId, nextChecklist) => {
      updateProject(projectId, {
        deliverablesChecklist: Array.isArray(nextChecklist) ? nextChecklist : [],
      })
    },
    [updateProject]
  )

  const deleteProject = useCallback(
    (projectId) => {
      setProjects((prev) => {
        const next = prev.filter((p) => p.id !== projectId)
        saveProjects(next)
        if (activeProjectId === projectId) {
          const fallbackId = next[0]?.id || null
          setActiveProjectIdState(fallbackId)
          saveActiveProjectId(fallbackId)
        }
        return next
      })
    },
    [activeProjectId]
  )

  const activeProject = useMemo(
    () => projects.find((project) => project.id === activeProjectId) || null,
    [projects, activeProjectId]
  )

  const value = useMemo(
    () => ({
      projects,
      activeProject,
      activeProjectId,
      setActiveProjectId,
      createProject,
      updateProject,
      recalculateQuestionsRisk,
      setQuestionMismatchReview,
      saveProjectBrief,
      updateProjectChecklist,
      deleteProject,
      health,
      refreshHealth,
      riskSync,
    }),
    [
      projects,
      activeProject,
      activeProjectId,
      setActiveProjectId,
      createProject,
      updateProject,
      recalculateQuestionsRisk,
      setQuestionMismatchReview,
      saveProjectBrief,
      updateProjectChecklist,
      deleteProject,
      health,
      refreshHealth,
      riskSync,
    ]
  )

  return <ScopeoraContext.Provider value={value}>{children}</ScopeoraContext.Provider>
}
