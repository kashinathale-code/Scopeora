import { useEffect } from 'react'
import {
  AlertOctagon,
  Check,
  Flame,
  ListChecks,
  RotateCcw,
  ShieldAlert,
  SkipForward,
  Sparkles,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  EmptyState,
  ErrorState,
  HoursAtRiskMeter,
  LoadingState,
  MetricCard,
  StatusBadge,
} from '../components'
import { useScopeora } from '../hooks/useScopeora'

const PRIORITY_VARIANTS = {
  High: 'danger',
  Medium: 'warning',
  Low: 'teal',
}

const STATUS_META = {
  unanswered: { label: 'Unanswered', variant: 'neutral' },
  pending_review: { label: 'Pending Review', variant: 'warning' },
  approved: { label: 'Approved', variant: 'success' },
  needs_followup: { label: 'Needs Follow-up', variant: 'danger' },
  skipped: { label: 'Skipped (Unresolved)', variant: 'info' },
}

export function RiskAnalysisPage() {
  const navigate = useNavigate()
  const { activeProject, recalculateQuestionsRisk, riskSync } = useScopeora()

  const questions = activeProject?.analysis?.clarification_questions || []

  useEffect(() => {
    if (activeProject && questions.length > 0) {
      recalculateQuestionsRisk(activeProject.id, questions)
    }
    // Recalculate fresh from backend when opening Risk Dashboard or switching active project
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.id])

  if (!activeProject) {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="No active project selected"
        description="Select or create a project to view its deterministic rework risk dashboard."
        actionLabel="Create New Project"
        onAction={() => navigate('/projects/new')}
      />
    )
  }

  if (questions.length === 0) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No clarification questions to score yet"
        description="Run requirement extraction on the Requirements Analysis page or add clarification questions to calculate deterministic Hours-at-Risk."
        actionLabel="Go to Requirements Analysis"
        onAction={() => navigate('/analysis')}
        secondaryActionLabel="Open Clarification Questions"
        onSecondaryAction={() => navigate('/questions')}
      />
    )
  }

  const riskSummary = activeProject.riskSummary || null
  const rankedOpen = riskSummary?.ranked_open_questions || []
  const resolved = riskSummary?.resolved_questions || []
  const counts = riskSummary?.priority_counts || { high: 0, medium: 0, low: 0 }

  function updateSingleQuestion(questionId, patch) {
    const nextQuestions = questions.map((q) =>
      q.id === questionId ? { ...q, ...patch } : q
    )
    recalculateQuestionsRisk(activeProject.id, nextQuestions)
  }

  function handleProbabilityInput(questionId, rawValue) {
    const num = Number(rawValue)
    if (Number.isNaN(num)) return
    const clamped = Math.max(0, Math.min(1, num))
    updateSingleQuestion(questionId, { probability_wrong: clamped })
  }

  function handleChangeHoursInput(questionId, rawValue) {
    const num = Number(rawValue)
    if (Number.isNaN(num)) return
    const clamped = Math.max(0, num)
    updateSingleQuestion(questionId, { change_hours: clamped })
  }

  return (
    <div className="space-y-6">
      <HoursAtRiskMeter
        riskSummary={riskSummary}
        loading={riskSync.loading}
        onRecalculate={() => recalculateQuestionsRisk(activeProject.id, questions)}
      />

      {riskSync.error && (
        <ErrorState
          title="Backend Risk Recalculation Failed"
          message={riskSync.error}
          onRetry={() => recalculateQuestionsRisk(activeProject.id, questions)}
          retryLabel="Retry Risk Recalculation"
        />
      )}

      {riskSync.loading && !riskSummary && (
        <LoadingState
          title="Calculating deterministic rework risk..."
          description="Calling POST /api/v1/risk/recalculate in pure Python."
        />
      )}

      {/* Key Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total Hours at Risk"
          value={riskSummary ? `${riskSummary.total_hours_at_risk.toFixed(1)}h` : '--'}
          subtext="Sum of expected rework for open decisions"
          icon={ShieldAlert}
          accent="amber"
          badge={<StatusBadge variant="teal">Deterministic Python</StatusBadge>}
        />
        <MetricCard
          label="Open Decisions"
          value={riskSummary ? riskSummary.open_decisions_count : '--'}
          subtext="Unanswered, skipped, pending, follow-up"
          icon={ListChecks}
          accent="blue"
        />
        <MetricCard
          label="High Priority (>= 8h)"
          value={riskSummary ? counts.high : '--'}
          subtext="Critical scope ambiguity items"
          icon={Flame}
          accent="rose"
          badge={<StatusBadge variant="danger">High Band</StatusBadge>}
        />
        <MetricCard
          label="Medium / Low Open"
          value={riskSummary ? `${counts.medium} / ${counts.low}` : '--'}
          subtext="Medium: 3 to <8h • Low: <3h"
          icon={AlertOctagon}
          accent="teal"
        />
      </section>

      {/* Ranked Open Risk Table */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#142C45]">
              Ranked Open Decisions — {activeProject.title}
            </h3>
            <p className="text-xs text-slate-500">
              Sorted strictly from highest to lowest expected rework hours (
              <code className="rounded bg-slate-100 px-1 py-0.5">
                probability_wrong × change_hours
              </code>
              ). Edit values inline for live backend recalculation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/questions')}
            className="cursor-pointer rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#142C45] hover:bg-slate-200/70"
          >
            Edit Answers in Questions View
          </button>
        </div>

        {rankedOpen.length === 0 ? (
          <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-8 text-center text-sm font-medium text-emerald-800">
            All clarification questions are approved! Hours-at-Risk is 0.0 hrs. Reopen any
            decision below if scope changes.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead className="bg-[#F5F7FA] text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Rank & Question</th>
                  <th className="px-4 py-3 font-semibold">Developer Assumption</th>
                  <th className="px-4 py-3 font-semibold">P(Wrong)</th>
                  <th className="px-4 py-3 font-semibold">Change Hrs</th>
                  <th className="px-4 py-3 font-semibold">Expected Rework</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Status & Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rankedOpen.map((item, idx) => {
                  const statusMeta =
                    STATUS_META[item.resolution_status] || STATUS_META.unanswered
                  const hasAnswer = Boolean((item.client_answer || '').trim())
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="max-w-xs px-4 py-3.5 align-top">
                        <div className="flex items-center gap-1.5">
                          <span className="rounded bg-[#142C45] px-1.5 py-0.5 text-[10px] font-bold text-white">
                            #{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-[#4169E1]">
                            {item.id}
                          </span>
                          {item.related_requirement_id && (
                            <span className="text-[11px] text-slate-500">
                              ({item.related_requirement_id})
                            </span>
                          )}
                        </div>
                        <p className="mt-1 font-medium text-[#142C45]">
                          {item.question}
                        </p>
                        {hasAnswer && (
                          <p className="mt-1 rounded bg-amber-50 px-2 py-1 text-xs text-amber-900">
                            Answer draft: &ldquo;{item.client_answer}&rdquo;
                          </p>
                        )}
                      </td>

                      <td className="max-w-xs px-4 py-3.5 align-top text-xs leading-relaxed text-slate-600">
                        {item.developer_assumption || 'No assumption recorded'}
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <input
                          type="number"
                          min="0"
                          max="1"
                          step="0.05"
                          aria-label={`Probability wrong for ${item.id}`}
                          value={item.probability_wrong}
                          onChange={(e) =>
                            handleProbabilityInput(item.id, e.target.value)
                          }
                          className="w-20 rounded-lg border border-slate-200 bg-[#F5F7FA] px-2.5 py-1.5 text-xs font-semibold text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
                        />
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          aria-label={`Change hours for ${item.id}`}
                          value={item.change_hours}
                          onChange={(e) =>
                            handleChangeHoursInput(item.id, e.target.value)
                          }
                          className="w-20 rounded-lg border border-slate-200 bg-[#F5F7FA] px-2.5 py-1.5 text-xs font-semibold text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
                        />
                      </td>

                      <td className="px-4 py-3.5 align-top font-bold text-[#142C45]">
                        {item.expected_rework_hours.toFixed(2)} hrs
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <StatusBadge
                          variant={PRIORITY_VARIANTS[item.priority_level] || 'neutral'}
                        >
                          {item.priority_level}
                        </StatusBadge>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="space-y-2">
                          <StatusBadge variant={statusMeta.variant} dot>
                            {statusMeta.label}
                          </StatusBadge>
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={!hasAnswer}
                              title={
                                hasAnswer
                                  ? 'Approve client answer (excludes from Hours-at-Risk)'
                                  : 'Enter a client answer in Questions View before approving'
                              }
                              onClick={() =>
                                updateSingleQuestion(item.id, {
                                  resolution_status: 'approved',
                                })
                              }
                              className="inline-flex cursor-pointer items-center gap-1 rounded bg-[#218C83] px-2 py-1 text-[11px] font-semibold text-white hover:bg-[#1a736b] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Check className="h-3 w-3" />
                              Approve
                            </button>
                            {item.resolution_status === 'skipped' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSingleQuestion(item.id, {
                                    resolution_status: hasAnswer
                                      ? 'pending_review'
                                      : 'unanswered',
                                  })
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-amber-300 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-800"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Reopen
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  updateSingleQuestion(item.id, {
                                    resolution_status: 'skipped',
                                  })
                                }
                                className="inline-flex cursor-pointer items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                              >
                                <SkipForward className="h-3 w-3" />
                                Skip
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Resolved / Approved Decisions */}
      {resolved.length > 0 && (
        <section className="rounded-xl border border-emerald-200/80 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-semibold text-[#142C45]">
                Approved & Resolved Decisions ({resolved.length})
              </h3>
              <p className="text-xs text-slate-500">
                Excluded from Hours-at-Risk. Reopening any item restores its expected rework
                hours immediately.
              </p>
            </div>
            <StatusBadge variant="success">
              {riskSummary?.resolved_hours_mitigated.toFixed(1)} hrs Mitigated
            </StatusBadge>
          </div>

          <div className="mt-4 space-y-2.5">
            {resolved.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F5F7FA] p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-[#142C45]">{item.id}</span>
                    <StatusBadge variant="success">Approved</StatusBadge>
                    <span className="text-xs text-slate-500">
                      Mitigated: {item.expected_rework_hours.toFixed(2)}h
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-medium text-[#142C45]">
                    {item.question}
                  </p>
                  {item.client_answer && (
                    <p className="mt-1 text-xs text-slate-600">
                      Approved Answer: {item.client_answer}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    updateSingleQuestion(item.id, {
                      resolution_status: (item.client_answer || '').trim()
                        ? 'pending_review'
                        : 'unanswered',
                    })
                  }
                  className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reopen Decision
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
