import axios from 'axios'

export const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '')

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 6000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export async function checkBackendHealth() {
  const startedAt = performance.now()
  try {
    const response = await apiClient.get('/health')
    const latencyMs = Math.round(performance.now() - startedAt)
    return {
      ok: response.data?.status === 'ok',
      data: response.data,
      latencyMs,
      checkedAt: new Date().toISOString(),
      error: null,
    }
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt)
    const message =
      err.response?.data?.detail ||
      err.message ||
      'Unable to reach Scopeora FastAPI backend.'
    return {
      ok: false,
      data: null,
      latencyMs,
      checkedAt: new Date().toISOString(),
      error: message,
    }
  }
}

export async function analyzeProjectRequirements(project) {
  const payload = {
    project_id: project.id,
    project_title: project.title,
    client_name: project.clientName || null,
    client_messages: project.clientMessages,
    developer_notes: project.developerNotes || null,
    assumptions: (project.assumptions || []).map((a) => ({
      id: a.id,
      topic: 'Developer Assumption',
      assumption: a.text,
    })),
  }

  try {
    const response = await apiClient.post('/api/v1/analyze', payload, {
      timeout: 35000,
    })
    return {
      ok: true,
      httpStatus: response.status,
      data: response.data,
      error: null,
    }
  } catch (err) {
    const responseData = err.response?.data
    const detail =
      responseData?.detail ||
      (Array.isArray(responseData?.detail)
        ? responseData.detail.map((d) => d.msg).join('; ')
        : null) ||
      err.message ||
      'Unable to analyze requirements with the Scopeora backend.'

    return {
      ok: false,
      httpStatus: err.response?.status || null,
      errorCode: responseData?.error_code || 'network_error',
      manualFallbackAvailable: responseData?.manual_fallback_available ?? true,
      originalClientMessage:
        responseData?.original_client_message || project.clientMessages,
      detail,
      data: null,
    }
  }
}

export async function recalculateProjectRisk(projectId, questions = []) {
  const payload = {
    project_id: projectId,
    questions: questions.map((q) => ({
      id: q.id,
      question: q.question || 'Clarification question',
      explanation: q.explanation || '',
      related_requirement_id: q.related_requirement_id || '',
      developer_assumption: q.developer_assumption || '',
      suggested_answer_options: Array.isArray(q.suggested_answer_options)
        ? q.suggested_answer_options
        : [],
      client_answer: q.client_answer || '',
      resolution_status: q.resolution_status || 'unanswered',
      probability_wrong: Number.isFinite(Number(q.probability_wrong))
        ? Number(q.probability_wrong)
        : 0.5,
      change_hours: Number.isFinite(Number(q.change_hours))
        ? Number(q.change_hours)
        : 0,
    })),
  }

  try {
    const response = await apiClient.post('/api/v1/risk/recalculate', payload, {
      timeout: 10000,
    })
    return {
      ok: true,
      httpStatus: response.status,
      data: response.data,
      error: null,
    }
  } catch (err) {
    const responseData = err.response?.data
    const detail =
      (Array.isArray(responseData?.detail)
        ? responseData.detail.map((d) => `${d.loc?.slice(-1)[0] || 'field'}: ${d.msg}`).join('; ')
        : responseData?.detail) ||
      err.message ||
      'Unable to recalculate risk with the Scopeora backend.'

    return {
      ok: false,
      httpStatus: err.response?.status || null,
      detail,
      data: null,
    }
  }
}

export async function generateProjectBrief(project) {
  const confirmedReqs = project.analysis?.confirmed || []
  const unclearReqs = project.analysis?.unclear || []
  const missingReqs = project.analysis?.missing || []
  const allRequirements = [...confirmedReqs, ...unclearReqs, ...missingReqs]
  const questions = project.analysis?.clarification_questions || []
  const checklist = Array.isArray(project.deliverablesChecklist)
    ? project.deliverablesChecklist
    : []

  const payload = {
    project_id: project.id,
    project_title: project.title,
    client_name: project.clientName || null,
    estimated_budget: project.estimatedBudget || null,
    target_timeline: project.targetTimeline || null,
    original_client_message: project.clientMessages || '',
    developer_notes: project.developerNotes || null,
    requirements: allRequirements,
    questions: questions.map((q) => ({
      id: q.id,
      question: q.question || 'Clarification question',
      explanation: q.explanation || '',
      related_requirement_id: q.related_requirement_id || '',
      developer_assumption: q.developer_assumption || '',
      suggested_answer_options: Array.isArray(q.suggested_answer_options)
        ? q.suggested_answer_options
        : [],
      client_answer: q.client_answer || '',
      resolution_status: q.resolution_status || 'unanswered',
      probability_wrong: Number.isFinite(Number(q.probability_wrong))
        ? Number(q.probability_wrong)
        : 0.5,
      change_hours: Number.isFinite(Number(q.change_hours))
        ? Number(q.change_hours)
        : 0,
    })),
    assumptions: (project.assumptions || []).map((a) => ({
      id: a.id,
      topic: 'Developer Assumption',
      assumption: a.text,
    })),
    deliverables_checklist: checklist,
  }

  try {
    const response = await apiClient.post('/api/v1/brief/generate', payload, {
      timeout: 15000,
    })
    return {
      ok: true,
      httpStatus: response.status,
      data: response.data,
      error: null,
    }
  } catch (err) {
    const responseData = err.response?.data
    const detail =
      (Array.isArray(responseData?.detail)
        ? responseData.detail
            .map((d) => `${d.loc?.slice(-1)[0] || 'field'}: ${d.msg}`)
            .join('; ')
        : responseData?.detail) ||
      err.message ||
      'Unable to generate project brief from the Scopeora backend.'

    return {
      ok: false,
      httpStatus: err.response?.status || null,
      detail,
      data: null,
    }
  }
}

export async function probeV1Endpoint(endpoint, payload) {
  try {
    const response = await apiClient.post(endpoint, payload)
    return {
      reachable: true,
      httpStatus: response.status,
      data: response.data,
    }
  } catch (err) {
    if (err.response) {
      return {
        reachable: true,
        httpStatus: err.response.status,
        data: err.response.data,
      }
    }
    return {
      reachable: false,
      httpStatus: null,
      data: { detail: err.message || 'Network error reaching backend endpoint.' },
    }
  }
}
