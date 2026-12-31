import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  Check,
  ClipboardCheck,
  Copy,
  Eye,
  FileText,
  Pencil,
  RefreshCw,
  Save,
  Sparkles,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  DeliverablesChecklist,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '../components'
import { useScopeora } from '../hooks/useScopeora'
import { generateProjectBrief } from '../services/api'
import {
  buildManualFallbackBrief,
  copyTextToClipboard,
  formatBriefAsMarkdown,
  formatSectionAsText,
  TBC_LABEL,
} from '../utils/brief'

function listToMultiline(items = []) {
  return Array.isArray(items) ? items.join('\n') : ''
}

function multilineToList(text = '') {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

export function ProjectBriefPage() {
  const navigate = useNavigate()
  const { activeProject, saveProjectBrief, updateProjectChecklist } = useScopeora()

  const [isGenerating, setIsGenerating] = useState(false)
  const [generateError, setGenerateError] = useState(null)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)
  const [isEditing, setIsEditing] = useState(false)
  const [isPreviewMode, setIsPreviewMode] = useState(false)
  const [copiedKey, setCopiedKey] = useState(null)
  const [clipboardError, setClipboardError] = useState('')
  const [editDraft, setEditDraft] = useState(null)

  const briefState = activeProject?.briefState || null
  const brief = briefState?.data || null
  const checklist = activeProject?.deliverablesChecklist || []

  useEffect(() => {
    setIsEditing(false)
    setConfirmRegenerate(false)
    setGenerateError(null)
    setEditDraft(brief ? structuredClone(brief) : null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.id])

  if (!activeProject) {
    return (
      <EmptyState
        icon={ClipboardCheck}
        title="No active project selected"
        description="Select or create a project to assemble its final project brief and deliverables checklist."
        actionLabel="Create New Project"
        onAction={() => navigate('/projects/new')}
      />
    )
  }

  async function executeGenerate(forceReplace = false) {
    if (briefState?.hasManualEdits && !forceReplace) {
      setConfirmRegenerate(true)
      return
    }

    setConfirmRegenerate(false)
    setIsGenerating(true)
    setGenerateError(null)

    const result = await generateProjectBrief(activeProject)
    setIsGenerating(false)

    if (!result.ok) {
      setGenerateError(result)
      return
    }

    saveProjectBrief(activeProject.id, result.data, {
      hasManualEdits: false,
      source: 'backend',
      seedChecklist: true,
    })
    setEditDraft(structuredClone(result.data))
    setIsEditing(false)
  }

  function handleUseOfflineFallback() {
    const fallbackBrief = buildManualFallbackBrief(activeProject)
    saveProjectBrief(activeProject.id, fallbackBrief, {
      hasManualEdits: true,
      source: 'manual_fallback',
      seedChecklist: true,
    })
    setEditDraft(structuredClone(fallbackBrief))
    setGenerateError(null)
    setIsEditing(true)
  }

  function handleStartEditing() {
    const baseBrief = brief || buildManualFallbackBrief(activeProject)
    setEditDraft(structuredClone(baseBrief))
    setIsPreviewMode(false)
    setIsEditing(true)
  }

  function handleSaveEdits() {
    if (!editDraft) return
    saveProjectBrief(activeProject.id, editDraft, {
      hasManualEdits: true,
      source: briefState?.source || 'manual_edit',
      seedChecklist: false,
    })
    setIsEditing(false)
  }

  async function handleCopy(key, text) {
    setClipboardError('')
    try {
      await copyTextToClipboard(text)
      setCopiedKey(key)
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev))
      }, 2000)
    } catch (err) {
      setClipboardError(err.message || 'Unable to copy to clipboard.')
    }
  }

  function SectionCopyButton({ sectionKey }) {
    const isCopied = copiedKey === sectionKey
    return (
      <button
        type="button"
        onClick={() => handleCopy(sectionKey, formatSectionAsText(sectionKey, brief))}
        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#142C45] transition-colors hover:bg-slate-50"
      >
        {isCopied ? (
          <>
            <Check className="h-3.5 w-3.5 text-[#218C83]" />
            Copied
          </>
        ) : (
          <>
            <Copy className="h-3.5 w-3.5 text-slate-400" />
            Copy Section
          </>
        )}
      </button>
    )
  }

  const fullMarkdown = brief ? formatBriefAsMarkdown(brief, checklist) : ''

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#142C45]">
                Final Project Brief — {activeProject.title}
              </h2>
              {briefState ? (
                <StatusBadge variant={briefState.hasManualEdits ? 'warning' : 'teal'}>
                  {briefState.hasManualEdits ? 'Manually Edited' : 'Generated'}
                </StatusBadge>
              ) : (
                <StatusBadge variant="neutral">Not Generated</StatusBadge>
              )}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Grounded deterministically via{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[#142C45]">
                POST /api/v1/brief/generate
              </code>
              . Missing budgets, dates, or unapproved answers are never invented or promoted.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {brief && !isEditing && (
              <>
                <button
                  type="button"
                  onClick={() => setIsPreviewMode((prev) => !prev)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-xs font-semibold text-[#142C45] hover:bg-slate-200/70"
                >
                  {isPreviewMode ? (
                    <>
                      <FileText className="h-3.5 w-3.5 text-[#4169E1]" />
                      Section View
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 text-[#4169E1]" />
                      Preview Brief
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleStartEditing}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#142C45] hover:bg-slate-50"
                >
                  <Pencil className="h-3.5 w-3.5 text-[#4169E1]" />
                  Edit Brief
                </button>
                <button
                  type="button"
                  onClick={() => handleCopy('full', fullMarkdown)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#142C45] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0B1B2E]"
                >
                  {copiedKey === 'full' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#5eead4]" />
                      Copied Full Brief
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Full Brief
                    </>
                  )}
                </button>
              </>
            )}

            {isEditing && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setEditDraft(brief ? structuredClone(brief) : null)
                    setIsEditing(false)
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdits}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#4169E1] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#3457c2]"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Changes
                </button>
              </>
            )}

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => executeGenerate(false)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#218C83] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1a736b] disabled:opacity-60"
            >
              {isGenerating ? (
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {isGenerating
                ? 'Generating Brief...'
                : brief
                  ? 'Regenerate Brief'
                  : 'Generate Final Brief'}
            </button>
          </div>
        </div>
      </section>

      {clipboardError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
          {clipboardError}
        </div>
      )}

      {/* Regeneration Confirmation Guard */}
      {confirmRegenerate && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-5 shadow-xs">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <h3 className="text-sm font-bold text-amber-950">
                  Manual Edits Detected — Confirm Regeneration
                </h3>
                <p className="mt-1 text-xs text-amber-800">
                  This project brief contains manual developer edits. Regenerating will replace
                  edited brief sections with a fresh brief assembled from current project data.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setConfirmRegenerate(false)}
                className="cursor-pointer rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
              >
                Keep Manual Edits
              </button>
              <button
                type="button"
                onClick={() => executeGenerate(true)}
                className="cursor-pointer rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
              >
                Replace with Regenerated Brief
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Loading State */}
      {isGenerating && (
        <LoadingState
          title="Assembling grounded project brief..."
          description="Compiling confirmed requirements, approved decisions, pending items, and budget/timeline data via POST /api/v1/brief/generate."
        />
      )}

      {/* Error State with Retry + Offline Manual Fallback */}
      {generateError && !isGenerating && (
        <div className="space-y-3">
          <ErrorState
            title={`Brief Generation Failed${
              generateError.httpStatus ? ` (HTTP ${generateError.httpStatus})` : ''
            }`}
            message={generateError.detail}
            onRetry={() => executeGenerate(true)}
            retryLabel="Retry Brief Generation"
          />
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleUseOfflineFallback}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#142C45] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1B2E]"
            >
              <Pencil className="h-3.5 w-3.5" />
              Assemble & Edit Brief Manually (Offline Fallback)
            </button>
          </div>
        </div>
      )}

      {/* Empty Brief State */}
      {!brief && !isGenerating && !isEditing && (
        <EmptyState
          icon={ClipboardCheck}
          title="Final project brief not generated yet"
          description="Click Generate Final Brief to assemble all confirmed requirements, approved client answers, pending decisions, and deliverables from your project data."
          actionLabel="Generate Final Brief"
          onAction={() => executeGenerate(true)}
          secondaryActionLabel="Create / Edit Brief Manually"
          onSecondaryAction={handleStartEditing}
        />
      )}

      {/* Document Preview Mode */}
      {brief && isPreviewMode && !isEditing && (
        <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-[#142C45]">
              Document Preview (Markdown Export)
            </h3>
            <StatusBadge variant="teal">Ready to Share</StatusBadge>
          </div>
          <pre className="mt-4 whitespace-pre-wrap rounded-xl border border-slate-200 bg-[#F5F7FA] p-5 font-sans text-sm leading-relaxed text-[#142C45]">
            {fullMarkdown}
          </pre>
        </section>
      )}

      {/* Brief Editor Mode */}
      {isEditing && editDraft && (
        <section className="space-y-5 rounded-xl border border-[#4169E1]/30 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <h3 className="text-base font-bold text-[#142C45]">
              Edit Project Brief Sections
            </h3>
            <StatusBadge variant="info">Editing Mode</StatusBadge>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Project Name
              </label>
              <input
                type="text"
                value={editDraft.project_overview.project_name}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    project_overview: {
                      ...editDraft.project_overview,
                      project_name: e.target.value,
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Client Name
              </label>
              <input
                type="text"
                value={editDraft.project_overview.client_name}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    project_overview: {
                      ...editDraft.project_overview,
                      client_name: e.target.value,
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Budget
              </label>
              <input
                type="text"
                value={editDraft.budget_and_timeline.budget}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    budget_and_timeline: {
                      ...editDraft.budget_and_timeline,
                      budget: e.target.value,
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Timeline / Deadline
              </label>
              <input
                type="text"
                value={editDraft.budget_and_timeline.timeline}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    budget_and_timeline: {
                      ...editDraft.budget_and_timeline,
                      timeline: e.target.value,
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Project Objective
            </label>
            <textarea
              rows={2}
              value={editDraft.project_overview.objective}
              onChange={(e) =>
                setEditDraft({
                  ...editDraft,
                  project_overview: {
                    ...editDraft.project_overview,
                    objective: e.target.value,
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
              Executive Summary
            </label>
            <textarea
              rows={3}
              value={editDraft.project_overview.summary}
              onChange={(e) =>
                setEditDraft({
                  ...editDraft,
                  project_overview: {
                    ...editDraft.project_overview,
                    summary: e.target.value,
                  },
                })
              }
              className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Functional Requirements (One per line)
              </label>
              <textarea
                rows={4}
                value={listToMultiline(editDraft.functional_requirements)}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    functional_requirements: multilineToList(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Deliverables (One per line)
              </label>
              <textarea
                rows={4}
                value={listToMultiline(editDraft.deliverables)}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    deliverables: multilineToList(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Design Requirements (One per line)
              </label>
              <textarea
                rows={3}
                value={listToMultiline(editDraft.design_requirements)}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    design_requirements: multilineToList(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Technical Constraints (One per line)
              </label>
              <textarea
                rows={3}
                value={listToMultiline(editDraft.technical_constraints)}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    technical_constraints: multilineToList(e.target.value),
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Client Responsibilities (One per line)
              </label>
              <textarea
                rows={3}
                value={listToMultiline(editDraft.responsibilities.client)}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    responsibilities: {
                      ...editDraft.responsibilities,
                      client: multilineToList(e.target.value),
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                Developer Responsibilities (One per line)
              </label>
              <textarea
                rows={3}
                value={listToMultiline(editDraft.responsibilities.developer)}
                onChange={(e) =>
                  setEditDraft({
                    ...editDraft,
                    responsibilities: {
                      ...editDraft.responsibilities,
                      developer: multilineToList(e.target.value),
                    },
                  })
                }
                className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45]"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => {
                setEditDraft(brief ? structuredClone(brief) : null)
                setIsEditing(false)
              }}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveEdits}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#4169E1] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3457c2]"
            >
              <Save className="h-3.5 w-3.5" />
              Save Changes
            </button>
          </div>
        </section>
      )}

      {/* Structured 10-Section Brief View */}
      {brief && !isPreviewMode && !isEditing && (
        <div className="space-y-4">
          {/* 1. Project Overview */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#218C83]">
                  1. Project Overview
                </p>
                <h3 className="mt-0.5 text-lg font-bold text-[#142C45]">
                  {brief.project_overview?.project_name}
                </h3>
              </div>
              <SectionCopyButton sectionKey="overview" />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-lg bg-[#F5F7FA] p-3.5">
                <p className="text-xs font-semibold text-slate-500">Client</p>
                <p className="mt-1 text-sm font-medium text-[#142C45]">
                  {brief.project_overview?.client_name || TBC_LABEL}
                </p>
              </div>
              <div className="rounded-lg bg-[#F5F7FA] p-3.5">
                <p className="text-xs font-semibold text-slate-500">Project Objective</p>
                <p className="mt-1 text-sm font-medium text-[#142C45]">
                  {brief.project_overview?.objective || TBC_LABEL}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-700">
              {brief.project_overview?.summary}
            </p>
          </section>

          {/* 2. Confirmed Requirements */}
          <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#218C83]">
                  2. Confirmed Requirements
                </p>
                <p className="text-xs text-slate-500">
                  Strictly confirmed requirements only (unclear and missing items excluded).
                </p>
              </div>
              <SectionCopyButton sectionKey="confirmed" />
            </div>
            {brief.confirmed_requirements?.length > 0 ? (
              <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                {brief.confirmed_requirements.map((req) => (
                  <div
                    key={req.id}
                    className="rounded-xl border border-slate-200/80 bg-[#F5F7FA] p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#4169E1]">{req.id}</span>
                      <StatusBadge variant={req.evidence_valid ? 'success' : 'neutral'}>
                        {req.category}
                      </StatusBadge>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-[#142C45]">
                      {req.title}
                    </p>
                    {req.description && (
                      <p className="mt-1 text-xs text-slate-600">{req.description}</p>
                    )}
                    {req.source_quote && (
                      <p className="mt-2 rounded bg-white px-2.5 py-1.5 text-xs italic text-slate-600">
                        &ldquo;{req.source_quote}&rdquo;
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-4 text-sm italic text-slate-500">{TBC_LABEL}</p>
            )}
          </section>

          {/* 3-6 Grid: Functional, Deliverables, Design, Constraints */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[
              {
                key: 'functional',
                title: '3. Functional Requirements',
                items: brief.functional_requirements,
              },
              {
                key: 'deliverables',
                title: '4. Deliverables',
                items: brief.deliverables,
              },
              {
                key: 'design',
                title: '5. Design Requirements',
                items: brief.design_requirements,
              },
              {
                key: 'constraints',
                title: '6. Technical Constraints',
                items: brief.technical_constraints,
              },
            ].map((section) => (
              <section
                key={section.key}
                className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <h4 className="text-sm font-bold text-[#142C45]">{section.title}</h4>
                  <SectionCopyButton sectionKey={section.key} />
                </div>
                {section.items && section.items.length > 0 ? (
                  <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-700">
                    {section.items.map((item, idx) => (
                      <li key={`${section.key}-${idx}`}>{item}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-sm italic text-slate-500">{TBC_LABEL}</p>
                )}
              </section>
            ))}
          </div>

          {/* 7 & 8: Budget/Timeline + Responsibilities */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="text-sm font-bold text-[#142C45]">
                  7. Budget and Timeline
                </h4>
                <SectionCopyButton sectionKey="budget_timeline" />
              </div>
              <div className="mt-3 space-y-2.5 text-sm">
                <div className="flex justify-between rounded-lg bg-[#F5F7FA] px-3.5 py-2.5">
                  <span className="font-medium text-slate-500">Budget</span>
                  <span className="font-semibold text-[#142C45]">
                    {brief.budget_and_timeline?.budget || TBC_LABEL}
                  </span>
                </div>
                <div className="flex justify-between rounded-lg bg-[#F5F7FA] px-3.5 py-2.5">
                  <span className="font-medium text-slate-500">Timeline / Deadline</span>
                  <span className="font-semibold text-[#142C45]">
                    {brief.budget_and_timeline?.timeline || TBC_LABEL}
                  </span>
                </div>
                {brief.budget_and_timeline?.notes && (
                  <p className="text-xs text-slate-600">
                    Deadline notes: {brief.budget_and_timeline.notes}
                  </p>
                )}
              </div>
            </section>

            <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="text-sm font-bold text-[#142C45]">8. Responsibilities</h4>
                <SectionCopyButton sectionKey="responsibilities" />
              </div>
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-[#F5F7FA] p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Client Responsibilities
                  </p>
                  {brief.responsibilities?.client?.length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                      {brief.responsibilities.client.map((r, i) => (
                        <li key={`cl-${i}`}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs italic text-slate-500">{TBC_LABEL}</p>
                  )}
                </div>
                <div className="rounded-lg bg-[#F5F7FA] p-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Developer Responsibilities
                  </p>
                  {brief.responsibilities?.developer?.length > 0 ? (
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                      {brief.responsibilities.developer.map((r, i) => (
                        <li key={`dev-${i}`}>{r}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-2 text-xs italic text-slate-500">{TBC_LABEL}</p>
                  )}
                </div>
              </div>
            </section>
          </div>

          {/* 9 & 10: Approved vs Pending Decisions */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-emerald-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="text-sm font-bold text-[#142C45]">
                  9. Approved Decisions ({brief.approved_decisions?.length || 0})
                </h4>
                <SectionCopyButton sectionKey="approved_decisions" />
              </div>
              {brief.approved_decisions?.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  {brief.approved_decisions.map((d) => (
                    <div
                      key={d.question_id}
                      className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3 text-xs"
                    >
                      <p className="font-semibold text-[#142C45]">
                        [{d.question_id}] {d.question}
                      </p>
                      <p className="mt-1 font-medium text-emerald-800">
                        Approved: {d.approved_answer}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs italic text-slate-500">
                  No explicitly approved client decisions yet.
                </p>
              )}
            </section>

            <section className="rounded-xl border border-amber-200/80 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <h4 className="text-sm font-bold text-[#142C45]">
                  10. Pending Decisions ({brief.pending_decisions?.length || 0})
                </h4>
                <SectionCopyButton sectionKey="pending_decisions" />
              </div>
              {brief.pending_decisions?.length > 0 ? (
                <div className="mt-3 space-y-2.5">
                  {brief.pending_decisions.map((d) => (
                    <div
                      key={d.question_id}
                      className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#142C45]">
                          [{d.question_id}]
                        </span>
                        <StatusBadge variant="warning">
                          {d.resolution_status}
                        </StatusBadge>
                      </div>
                      <p className="mt-1 font-medium text-[#142C45]">{d.question}</p>
                      <p className="mt-1 text-slate-600">
                        {d.recorded_answer
                          ? `Recorded (Unapproved): ${d.recorded_answer}`
                          : 'No client answer recorded yet.'}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-xs italic text-slate-500">
                  All decisions have been approved.
                </p>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Deliverables Checklist (Always accessible and persisted in Local Storage) */}
      <DeliverablesChecklist
        items={checklist}
        onChange={(nextChecklist) =>
          updateProjectChecklist(activeProject.id, nextChecklist)
        }
      />

      {/* Separate Original Client Evidence Reference */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <h4 className="text-sm font-semibold text-[#142C45]">
            Original Client Evidence (Preserved Separately)
          </h4>
          <StatusBadge variant="navy">Immutable Source</StatusBadge>
        </div>
        <pre className="mt-3 whitespace-pre-wrap rounded-lg border border-slate-200/70 bg-[#F5F7FA] p-4 font-sans text-xs leading-relaxed text-slate-600">
          {brief?.original_client_message || activeProject.clientMessages}
        </pre>
      </section>
    </div>
  )
}
