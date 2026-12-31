import { ArrowRight, CheckCircle2, Clock, GitBranch } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { EmptyState, StatusBadge } from '../components'
import { useScopeora } from '../hooks/useScopeora'
import { computeChecklistStats } from '../utils/brief'
import { buildMismatchComparisons, MISMATCH_STATUS } from '../utils/mismatch'

export function ClarificationRoadmapPage() {
  const navigate = useNavigate()
  const { activeProject } = useScopeora()

  if (!activeProject) {
    return (
      <EmptyState
        icon={GitBranch}
        title="No active project selected"
        description="Create or select a project to view its sequenced clarification roadmap."
        actionLabel="Create New Project"
        onAction={() => navigate('/projects/new')}
      />
    )
  }

  const analysis = activeProject.analysis || null
  const questions = analysis?.clarification_questions || []
  const riskSummary = activeProject.riskSummary || null
  const comparisons = buildMismatchComparisons(activeProject)
  const briefState = activeProject.briefState || null
  const checklistStats = computeChecklistStats(activeProject.deliverablesChecklist || [])

  const openQuestionsCount = questions.filter(
    (q) => q.resolution_status !== 'approved'
  ).length
  const unreviewedMismatchesCount = comparisons.filter(
    (c) => c.comparisonStatus === MISMATCH_STATUS.MISMATCH && !c.reviewed
  ).length

  const stages = [
    {
      step: 'Stage 1',
      title: 'Intake & Assumption Capture',
      detail: `${activeProject.clientMessages.length} characters captured with ${activeProject.assumptions?.length || 0} initial developer assumption(s).`,
      status: 'Completed',
      variant: 'success',
      ctaLabel: 'Review Requirements',
      ctaPath: '/analysis',
    },
    {
      step: 'Stage 2',
      title: 'High-Risk Ambiguity & Question Triage',
      detail: analysis
        ? `${questions.length} clarification question(s) generated; ${riskSummary ? `${riskSummary.total_hours_at_risk.toFixed(1)} hrs at risk across ${riskSummary.open_decisions_count} open decision(s).` : 'ready for risk scoring.'}`
        : 'Run requirement extraction to identify unclear and missing scope items.',
      status: analysis ? 'Completed' : 'Pending',
      variant: analysis ? 'success' : 'neutral',
      ctaLabel: analysis ? 'Open Risk Dashboard' : 'Run AI Extraction',
      ctaPath: analysis ? '/risk' : '/analysis',
    },
    {
      step: 'Stage 3',
      title: 'Client Answers, Approvals & Mismatch Review',
      detail:
        questions.length === 0
          ? 'Waiting for clarification questions from Stage 2.'
          : openQuestionsCount === 0 && unreviewedMismatchesCount === 0
            ? 'All client answers are explicitly approved and mismatches reviewed.'
            : `${openQuestionsCount} open decision(s) awaiting approval • ${unreviewedMismatchesCount} unreviewed mismatch(es).`,
      status:
        questions.length === 0
          ? 'Pending'
          : openQuestionsCount === 0 && unreviewedMismatchesCount === 0
            ? 'Completed'
            : 'In Progress',
      variant:
        questions.length === 0
          ? 'neutral'
          : openQuestionsCount === 0 && unreviewedMismatchesCount === 0
            ? 'success'
            : 'warning',
      ctaLabel: 'Open Mismatch Map',
      ctaPath: '/mismatch',
    },
    {
      step: 'Stage 4',
      title: 'Final Project Brief & Deliverables Sign-Off',
      detail: briefState
        ? `Final brief generated (${briefState.hasManualEdits ? 'manually edited' : 'synced'}) • Checklist ${checklistStats.completedItems}/${checklistStats.totalDeliverables} completed (${checklistStats.completionPercentage}%).`
        : 'Assemble the grounded 10-section brief and deliverables checklist before coding.',
      status:
        briefState &&
        (checklistStats.totalDeliverables === 0 || checklistStats.completionPercentage === 100)
          ? 'Completed'
          : briefState
            ? 'In Progress'
            : 'Pending',
      variant:
        briefState &&
        (checklistStats.totalDeliverables === 0 || checklistStats.completionPercentage === 100)
          ? 'success'
          : briefState
            ? 'warning'
            : 'neutral',
      ctaLabel: 'Open Final Brief',
      ctaPath: '/brief',
    },
  ]

  const completedStages = stages.filter((s) => s.status === 'Completed').length

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base font-semibold text-[#142C45]">
              Clarification Roadmap — {activeProject.title}
            </h3>
            <p className="text-xs text-slate-500">
              Live progress across all pre-development clarification gates.
            </p>
          </div>
          <StatusBadge variant={completedStages === 4 ? 'success' : 'teal'}>
            {completedStages} / 4 Stages Complete
          </StatusBadge>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {stages.map((stage) => (
            <div
              key={stage.step}
              className="flex flex-col justify-between rounded-xl border border-slate-200/80 bg-[#F5F7FA] p-5"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#4169E1]">
                    {stage.step}
                  </span>
                  <StatusBadge variant={stage.variant} dot>
                    {stage.status === 'Completed' ? (
                      <CheckCircle2 className="h-3 w-3" />
                    ) : (
                      <Clock className="h-3 w-3" />
                    )}
                    {stage.status}
                  </StatusBadge>
                </div>
                <h4 className="mt-2 text-sm font-semibold text-[#142C45]">
                  {stage.title}
                </h4>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {stage.detail}
                </p>
              </div>

              <div className="mt-4 pt-2">
                <button
                  type="button"
                  onClick={() => navigate(stage.ctaPath)}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-[#142C45] ring-1 ring-slate-200 transition-colors hover:bg-slate-50"
                >
                  {stage.ctaLabel}
                  <ArrowRight className="h-3.5 w-3.5 text-[#218C83]" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
