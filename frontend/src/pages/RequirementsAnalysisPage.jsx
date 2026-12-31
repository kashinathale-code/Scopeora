import { useState } from 'react'
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileSearch,
  HelpCircle,
  Pencil,
  PencilLine,
  Plus,
  Quote,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
  XCircle,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  ClarificationQuestionCard,
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '../components'
import { useScopeora } from '../hooks/useScopeora'
import { analyzeProjectRequirements } from '../services/api'

const BUCKETS = [
  {
    key: 'confirmed',
    title: 'Confirmed Requirements',
    description: 'Explicitly stated by the client with verbatim quote evidence.',
    badge: 'success',
    icon: CheckCircle2,
  },
  {
    key: 'unclear',
    title: 'Unclear Requirements',
    description: 'Mentioned vaguely by the client and open to costly interpretation.',
    badge: 'warning',
    icon: HelpCircle,
  },
  {
    key: 'missing',
    title: 'Missing Requirements',
    description: 'Critical scope details absent from the client thread (no quote allowed).',
    badge: 'danger',
    icon: XCircle,
  },
]

const CATEGORY_OPTIONS = [
  { value: 'objective', label: 'Objective' },
  { value: 'feature', label: 'Feature' },
  { value: 'deliverable', label: 'Deliverable' },
  { value: 'constraint', label: 'Constraint' },
  { value: 'deadline', label: 'Deadline' },
  { value: 'responsibility', label: 'Responsibility' },
  { value: 'decision', label: 'Decision' },
]

function validateManualQuote(status, quote, originalClientMessage) {
  const trimmed = (quote || '').trim()
  if (status === 'missing') {
    if (trimmed) {
      return {
        source_quote: null,
        evidence_valid: false,
        evidence_error: 'Missing requirements must not contain a source quotation.',
      }
    }
    return { source_quote: null, evidence_valid: true, evidence_error: null }
  }

  if (!trimmed) {
    return {
      source_quote: null,
      evidence_valid: false,
      evidence_error: 'No verbatim source quote provided; flagged as unverified entry.',
    }
  }

  if (!originalClientMessage.includes(quote)) {
    return {
      source_quote: quote,
      evidence_valid: false,
      evidence_error: 'Quotation does not match the original client message verbatim.',
    }
  }

  return { source_quote: quote, evidence_valid: true, evidence_error: null }
}

function computeValidationSummary(confirmed = [], unclear = [], missing = []) {
  const all = [...confirmed, ...unclear, ...missing]
  const flagged = all.filter((item) => !item.evidence_valid).map((item) => item.id)
  return {
    total_requirements: all.length,
    valid_count: all.length - flagged.length,
    invalid_count: flagged.length,
    has_invalid_evidence: flagged.length > 0,
    flagged_requirement_ids: flagged,
  }
}

export function RequirementsAnalysisPage() {
  const navigate = useNavigate()
  const { activeProject, updateProject, recalculateQuestionsRisk } = useScopeora()

  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analyzeError, setAnalyzeError] = useState(null)
  const [showManualForm, setShowManualForm] = useState(false)

  const [manualStatus, setManualStatus] = useState('confirmed')
  const [manualCategory, setManualCategory] = useState('feature')
  const [manualTitle, setManualTitle] = useState('')
  const [manualDescription, setManualDescription] = useState('')
  const [manualQuote, setManualQuote] = useState('')
  const [manualNotes, setManualNotes] = useState('')
  const [manualError, setManualError] = useState('')

  const [editingKey, setEditingKey] = useState(null)
  const [editDraft, setEditDraft] = useState(null)

  if (!activeProject) {
    return (
      <EmptyState
        icon={FileSearch}
        title="No active project selected"
        description="Create or select a project first to analyze its client message thread and verify source evidence."
        actionLabel="Create New Project"
        onAction={() => navigate('/projects/new')}
        secondaryActionLabel="View Overview"
        onSecondaryAction={() => navigate('/')}
      />
    )
  }

  const analysis = activeProject.analysis || null

  async function handleRunAnalysis() {
    setIsAnalyzing(true)
    setAnalyzeError(null)
    const result = await analyzeProjectRequirements(activeProject)
    setIsAnalyzing(false)

    if (!result.ok) {
      setAnalyzeError(result)
      return
    }

    updateProject(activeProject.id, {
      status: 'analyzed',
      analysisState: 'analyzed',
      analysis: result.data,
    })
    if (Array.isArray(result.data?.clarification_questions)) {
      recalculateQuestionsRisk(
        activeProject.id,
        result.data.clarification_questions,
        result.data
      )
    }
  }

  function handleQuestionChange(updatedQuestion) {
    if (!analysis) return
    const nextQuestions = (analysis.clarification_questions || []).map((q) =>
      q.id === updatedQuestion.id ? updatedQuestion : q
    )
    recalculateQuestionsRisk(activeProject.id, nextQuestions)
  }

  function handleStartEdit(bucketKey, req) {
    setEditingKey(`${bucketKey}:${req.id}`)
    setEditDraft({
      id: req.id,
      bucketKey,
      title: req.title || '',
      description: req.description || '',
      category: req.category || 'feature',
      source_quote: req.source_quote || '',
      developer_notes: req.developer_notes || '',
      confidence: req.confidence ?? 1.0,
    })
  }

  function handleSaveEdit() {
    if (!analysis || !editDraft || !editDraft.title.trim()) return
    const originalText = activeProject.clientMessages
    const evidence = validateManualQuote(
      editDraft.bucketKey,
      editDraft.source_quote,
      originalText
    )

    const updatedItem = {
      id: editDraft.id,
      title: editDraft.title.trim(),
      description: editDraft.description.trim(),
      category: editDraft.category,
      status: editDraft.bucketKey,
      source_quote: evidence.source_quote,
      confidence: editDraft.confidence,
      developer_notes: editDraft.developer_notes.trim(),
      evidence_valid: evidence.evidence_valid,
      evidence_error: evidence.evidence_error,
    }

    const nextConfirmed =
      editDraft.bucketKey === 'confirmed'
        ? analysis.confirmed.map((r) => (r.id === editDraft.id ? updatedItem : r))
        : analysis.confirmed
    const nextUnclear =
      editDraft.bucketKey === 'unclear'
        ? analysis.unclear.map((r) => (r.id === editDraft.id ? updatedItem : r))
        : analysis.unclear
    const nextMissing =
      editDraft.bucketKey === 'missing'
        ? analysis.missing.map((r) => (r.id === editDraft.id ? updatedItem : r))
        : analysis.missing

    updateProject(activeProject.id, {
      analysis: {
        ...analysis,
        confirmed: nextConfirmed,
        unclear: nextUnclear,
        missing: nextMissing,
        evidence_summary: computeValidationSummary(
          nextConfirmed,
          nextUnclear,
          nextMissing
        ),
      },
    })

    setEditingKey(null)
    setEditDraft(null)
  }

  function handleDeleteRequirement(bucketKey, reqId) {
    if (!analysis) return
    const nextConfirmed =
      bucketKey === 'confirmed'
        ? analysis.confirmed.filter((r) => r.id !== reqId)
        : analysis.confirmed
    const nextUnclear =
      bucketKey === 'unclear'
        ? analysis.unclear.filter((r) => r.id !== reqId)
        : analysis.unclear
    const nextMissing =
      bucketKey === 'missing'
        ? analysis.missing.filter((r) => r.id !== reqId)
        : analysis.missing

    updateProject(activeProject.id, {
      analysis: {
        ...analysis,
        confirmed: nextConfirmed,
        unclear: nextUnclear,
        missing: nextMissing,
        evidence_summary: computeValidationSummary(
          nextConfirmed,
          nextUnclear,
          nextMissing
        ),
      },
    })
  }

  function handleAddManualRequirement(e) {
    e.preventDefault()
    if (!manualTitle.trim()) {
      setManualError('Requirement title is required.')
      return
    }

    const originalText = activeProject.clientMessages
    if (manualStatus === 'missing' && manualQuote.trim()) {
      setManualError('Missing requirements must not contain a source quotation.')
      return
    }

    const evidence = validateManualQuote(manualStatus, manualQuote, originalText)
    setManualError('')

    const existing = analysis || {
      status: 'ok',
      project_id: activeProject.id,
      project_title: activeProject.title,
      original_client_message: originalText,
      confirmed: [],
      unclear: [],
      missing: [],
      clarification_questions: [],
      model_used: 'manual_fallback',
      analyzed_at: new Date().toISOString(),
    }

    const bucketList = existing[manualStatus] || []
    const prefix =
      manualStatus === 'confirmed'
        ? 'MAN-C'
        : manualStatus === 'unclear'
          ? 'MAN-U'
          : 'MAN-M'

    const newItem = {
      id: `${prefix}${bucketList.length + 1}`,
      title: manualTitle.trim(),
      description: manualDescription.trim(),
      category: manualCategory,
      status: manualStatus,
      source_quote: evidence.source_quote,
      confidence: 1.0,
      developer_notes: manualNotes.trim(),
      evidence_valid: evidence.evidence_valid,
      evidence_error: evidence.evidence_error,
    }

    const nextConfirmed =
      manualStatus === 'confirmed' ? [...existing.confirmed, newItem] : existing.confirmed
    const nextUnclear =
      manualStatus === 'unclear' ? [...existing.unclear, newItem] : existing.unclear
    const nextMissing =
      manualStatus === 'missing' ? [...existing.missing, newItem] : existing.missing

    updateProject(activeProject.id, {
      status: 'manual_analysis',
      analysisState: 'manual_fallback',
      analysis: {
        ...existing,
        confirmed: nextConfirmed,
        unclear: nextUnclear,
        missing: nextMissing,
        evidence_summary: computeValidationSummary(
          nextConfirmed,
          nextUnclear,
          nextMissing
        ),
        analyzed_at: new Date().toISOString(),
      },
    })

    setManualTitle('')
    setManualDescription('')
    setManualQuote('')
    setManualNotes('')
  }

  return (
    <div className="space-y-6">
      {/* Header & Action Controls */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#142C45]">
                {activeProject.title}
              </h2>
              <StatusBadge variant={analysis ? 'teal' : 'neutral'} dot={Boolean(analysis)}>
                {analysis
                  ? analysis.model_used === 'manual_fallback'
                    ? 'Manual Fallback Active'
                    : `Analyzed (${analysis.model_used})`
                  : 'Not Analyzed Yet'}
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Extracts objectives, features, deliverables, constraints, deadlines,
              responsibilities, and decisions via{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[#142C45]">
                POST /api/v1/analyze
              </code>{' '}
              and verifies verbatim quotations in Python.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowManualForm((prev) => !prev)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2 text-xs font-semibold text-[#142C45] transition-colors hover:bg-slate-200/70"
            >
              <PencilLine className="h-4 w-4 text-[#4169E1]" />
              {showManualForm ? 'Hide Manual Fallback' : 'Manual Fallback'}
            </button>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={handleRunAnalysis}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#218C83] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1a736b] disabled:opacity-60"
            >
              {isAnalyzing ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {isAnalyzing
                ? 'Analyzing with Gemini...'
                : analysis
                  ? 'Re-run AI Analysis'
                  : 'Analyze Requirements with AI'}
            </button>
          </div>
        </div>
      </section>

      {/* Loading State */}
      {isAnalyzing && (
        <LoadingState
          title="Analyzing client requirements with Gemini..."
          description="Extracting confirmed, unclear, and missing requirements and checking verbatim source quotes against your original client message."
        />
      )}

      {/* Error State with Retry + Manual Fallback */}
      {analyzeError && !isAnalyzing && (
        <div className="space-y-3">
          <ErrorState
            title={`AI Requirement Extraction Failed${
              analyzeError.httpStatus ? ` (HTTP ${analyzeError.httpStatus})` : ''
            }`}
            message={`${analyzeError.detail} Your original client message has been preserved unchanged.`}
            onRetry={handleRunAnalysis}
            retryLabel="Retry AI Analysis"
          />
          {!showManualForm && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setShowManualForm(true)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#142C45] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B1B2E]"
              >
                <PencilLine className="h-4 w-4" />
                Open Manual Fallback Editor
              </button>
            </div>
          )}
        </div>
      )}

      {/* Manual Fallback Builder */}
      {showManualForm && (
        <section className="rounded-xl border border-[#4169E1]/30 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#142C45]">
                Manual Requirement Entry (Fallback Mode)
              </h3>
              <p className="text-xs text-slate-500">
                Add requirements manually when Gemini is unavailable. Confirmed and unclear quotes
                are checked verbatim against the original client thread.
              </p>
            </div>
            <StatusBadge variant="info">Manual Entry</StatusBadge>
          </div>

          <form onSubmit={handleAddManualRequirement} className="mt-4 space-y-4">
            {manualError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {manualError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Classification
                </label>
                <select
                  value={manualStatus}
                  onChange={(e) => setManualStatus(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1]"
                >
                  <option value="confirmed">Confirmed</option>
                  <option value="unclear">Unclear</option>
                  <option value="missing">Missing</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Category
                </label>
                <select
                  value={manualCategory}
                  onChange={(e) => setManualCategory(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1]"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Requirement Title *
                </label>
                <input
                  type="text"
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="e.g., Role-based access control for admin users"
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  placeholder="Describe what is specified or missing..."
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600">
                  Verbatim Source Quote{' '}
                  {manualStatus === 'missing' ? '(Disabled for Missing)' : ''}
                </label>
                <textarea
                  rows={2}
                  disabled={manualStatus === 'missing'}
                  value={manualStatus === 'missing' ? '' : manualQuote}
                  onChange={(e) => setManualQuote(e.target.value)}
                  placeholder={
                    manualStatus === 'missing'
                      ? 'Missing requirements must not have a source quote'
                      : 'Copy exact substring from the client message below...'
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white disabled:opacity-50"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={manualNotes}
                onChange={(e) => setManualNotes(e.target.value)}
                placeholder="Optional developer notes..."
                className="min-w-64 flex-1 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-xs text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
              />
              <button
                type="submit"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#142C45] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B1B2E]"
              >
                <Plus className="h-4 w-4" />
                Add Requirement
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Preserved Original Client Message Card */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-semibold text-[#142C45]">
              Original Client Message — {activeProject.title}
            </h3>
            <p className="text-xs text-slate-500">
              Client: {activeProject.clientName} • Preserved verbatim for evidence verification
            </p>
          </div>
          <StatusBadge variant="navy">Untrusted Input / Immutable Source</StatusBadge>
        </div>
        <pre className="mt-4 whitespace-pre-wrap rounded-lg border border-slate-200/70 bg-[#F5F7FA] p-4 font-sans text-sm leading-relaxed text-slate-700">
          {analysis?.original_client_message ?? activeProject.clientMessages}
        </pre>
      </section>

      {/* Evidence Validation Summary */}
      {analysis?.evidence_summary && (
        <section
          className={`rounded-xl border p-4 shadow-xs ${
            analysis.evidence_summary.has_invalid_evidence
              ? 'border-amber-200 bg-amber-50/70'
              : 'border-emerald-200 bg-emerald-50/70'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {analysis.evidence_summary.has_invalid_evidence ? (
                <AlertTriangle className="h-5 w-5 text-amber-600" />
              ) : (
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
              )}
              <div>
                <p className="text-sm font-semibold text-[#142C45]">
                  Python Evidence Validation:{' '}
                  {analysis.evidence_summary.valid_count} of{' '}
                  {analysis.evidence_summary.total_requirements} requirements verified
                </p>
                <p className="text-xs text-slate-600">
                  {analysis.evidence_summary.has_invalid_evidence
                    ? `Flagged unsupported or invalid quotations on: ${analysis.evidence_summary.flagged_requirement_ids.join(', ')}`
                    : 'All confirmed/unclear quotes match the original client message verbatim, and missing items have no fabricated quotes.'}
                </p>
              </div>
            </div>
            <StatusBadge
              variant={analysis.evidence_summary.has_invalid_evidence ? 'warning' : 'success'}
            >
              {analysis.evidence_summary.invalid_count} Flagged
            </StatusBadge>
          </div>
        </section>
      )}

      {/* Three Requirement Buckets */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {BUCKETS.map((bucket) => {
          const Icon = bucket.icon
          const items = analysis?.[bucket.key] || []
          return (
            <div
              key={bucket.key}
              className="flex flex-col rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-[#142C45]" />
                  <h4 className="text-sm font-semibold text-[#142C45]">
                    {bucket.title}
                  </h4>
                </div>
                <StatusBadge variant={bucket.badge}>{items.length} items</StatusBadge>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                {bucket.description}
              </p>

              {items.length === 0 ? (
                <div className="mt-4 flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-[#F5F7FA] p-6 text-center text-xs text-slate-500">
                  {analysis
                    ? `No ${bucket.key} requirements recorded.`
                    : 'Click "Analyze Requirements with AI" or use Manual Fallback above.'}
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  {items.map((req) => {
                    const isEditing = editingKey === `${bucket.key}:${req.id}`
                    return (
                      <article
                        key={req.id}
                        className={`rounded-xl border p-4 ${
                          req.evidence_valid
                            ? 'border-slate-200/80 bg-[#F5F7FA]'
                            : 'border-rose-200 bg-rose-50/60'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-[#4169E1]">
                              {req.id}
                            </span>
                            <StatusBadge variant="navy">
                              {req.category || 'feature'}
                            </StatusBadge>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <StatusBadge
                              variant={req.evidence_valid ? 'success' : 'danger'}
                            >
                              {req.evidence_valid
                                ? req.status === 'missing'
                                  ? 'No Quote (Valid)'
                                  : 'Evidence Verified'
                                : 'Invalid Evidence'}
                            </StatusBadge>
                            {!isEditing && (
                              <>
                                <button
                                  type="button"
                                  title="Edit requirement"
                                  onClick={() => handleStartEdit(bucket.key, req)}
                                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-white hover:text-[#142C45]"
                                >
                                  <Pencil className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  title="Delete requirement"
                                  onClick={() =>
                                    handleDeleteRequirement(bucket.key, req.id)
                                  }
                                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-100 hover:text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>

                        {isEditing && editDraft ? (
                          <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3">
                            <input
                              type="text"
                              value={editDraft.title}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, title: e.target.value })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-semibold text-[#142C45] outline-none focus:border-[#4169E1]"
                            />
                            <select
                              value={editDraft.category}
                              onChange={(e) =>
                                setEditDraft({ ...editDraft, category: e.target.value })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#142C45] outline-none focus:border-[#4169E1]"
                            >
                              {CATEGORY_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                            <textarea
                              rows={2}
                              value={editDraft.description}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  description: e.target.value,
                                })
                              }
                              placeholder="Description..."
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#4169E1]"
                            />
                            {bucket.key !== 'missing' && (
                              <textarea
                                rows={2}
                                value={editDraft.source_quote}
                                onChange={(e) =>
                                  setEditDraft({
                                    ...editDraft,
                                    source_quote: e.target.value,
                                  })
                                }
                                placeholder="Verbatim source quotation..."
                                className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#4169E1]"
                              />
                            )}
                            <input
                              type="text"
                              value={editDraft.developer_notes}
                              onChange={(e) =>
                                setEditDraft({
                                  ...editDraft,
                                  developer_notes: e.target.value,
                                })
                              }
                              placeholder="Developer notes..."
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 outline-none focus:border-[#4169E1]"
                            />
                            <div className="flex justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingKey(null)
                                  setEditDraft(null)
                                }}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600"
                              >
                                <X className="h-3.5 w-3.5" />
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={handleSaveEdit}
                                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#218C83] px-2.5 py-1 text-xs font-semibold text-white"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <h5 className="mt-2 text-sm font-semibold text-[#142C45]">
                              {req.title}
                            </h5>
                            {req.description && (
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                {req.description}
                              </p>
                            )}

                            {req.source_quote && (
                              <div className="mt-3 rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-700">
                                <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                                  <Quote className="h-3 w-3 text-[#218C83]" />
                                  Source Quotation
                                </p>
                                <p className="mt-1 italic">&ldquo;{req.source_quote}&rdquo;</p>
                              </div>
                            )}

                            {!req.evidence_valid && req.evidence_error && (
                              <p className="mt-2 rounded-md bg-rose-100/80 px-2.5 py-1.5 text-xs font-medium text-rose-700">
                                {req.evidence_error}
                              </p>
                            )}

                            {req.developer_notes && (
                              <p className="mt-2 text-xs text-slate-500">
                                <strong>Dev note:</strong> {req.developer_notes}
                              </p>
                            )}
                          </>
                        )}
                      </article>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </section>

      {/* Suggested Clarification Questions */}
      {analysis && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-[#142C45]">
                Suggested Clarification Questions (
                {analysis.clarification_questions?.length || 0})
              </h3>
              <p className="text-xs text-slate-500">
                Edit questions, explanations, and record client responses before explicitly
                approving answers.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/questions')}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#142C45] transition-colors hover:bg-slate-50"
            >
              Open Full Questions View
            </button>
          </div>

          {!analysis.clarification_questions ||
          analysis.clarification_questions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              No clarification questions generated yet. You can add questions manually in the
              Clarification Questions view.
            </div>
          ) : (
            <div className="space-y-4">
              {analysis.clarification_questions.map((question) => (
                <ClarificationQuestionCard
                  key={question.id}
                  question={question}
                  onChange={handleQuestionChange}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}
