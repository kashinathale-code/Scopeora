import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  GitCompare,
  HelpCircle,
  Sparkles,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  EmptyState,
  MetricCard,
  MismatchComparisonCard,
  StatusBadge,
} from '../components'
import { useScopeora } from '../hooks/useScopeora'
import {
  buildMismatchComparisons,
  MISMATCH_STATUS,
  summarizeMismatchComparisons,
} from '../utils/mismatch'

export function MismatchMapPage() {
  const navigate = useNavigate()
  const {
    activeProject,
    recalculateQuestionsRisk,
    setQuestionMismatchReview,
  } = useScopeora()

  if (!activeProject) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="No active project selected"
        description="Select or create a project to compare developer assumptions against recorded client answers."
        actionLabel="Create New Project"
        onAction={() => navigate('/projects/new')}
      />
    )
  }

  const questions = activeProject.analysis?.clarification_questions || []
  const comparisons = buildMismatchComparisons(activeProject)
  const summary = summarizeMismatchComparisons(comparisons)

  if (comparisons.length === 0) {
    return (
      <EmptyState
        icon={GitCompare}
        title="No assumption comparisons yet"
        description="Run requirement extraction or add clarification questions first so Scopeora can compare developer assumptions against recorded client answers."
        actionLabel="Go to Requirements Analysis"
        onAction={() => navigate('/analysis')}
        secondaryActionLabel="Open Clarification Questions"
        onSecondaryAction={() => navigate('/questions')}
      />
    )
  }

  const mismatches = comparisons.filter(
    (c) => c.comparisonStatus === MISMATCH_STATUS.MISMATCH
  )
  const matches = comparisons.filter(
    (c) => c.comparisonStatus === MISMATCH_STATUS.MATCH
  )
  const awaitingAnswers = comparisons.filter(
    (c) => c.comparisonStatus === MISMATCH_STATUS.AWAITING_ANSWER
  )
  const missingAssumptions = comparisons.filter(
    (c) => c.comparisonStatus === MISMATCH_STATUS.ASSUMPTION_NOT_PROVIDED
  )

  function handleUpdateAssumption(questionId, nextAssumption) {
    const nextQuestions = questions.map((q) =>
      q.id === questionId ? { ...q, developer_assumption: nextAssumption } : q
    )
    recalculateQuestionsRisk(activeProject.id, nextQuestions)
  }

  function handleUpdateClientAnswer(questionId, nextAnswer) {
    // Recording or editing a client answer must NOT auto-approve it.
    const nextQuestions = questions.map((q) => {
      if (q.id !== questionId) return q
      return {
        ...q,
        client_answer: nextAnswer,
        resolution_status: nextAnswer.trim() ? 'pending_review' : 'unanswered',
      }
    })
    recalculateQuestionsRisk(activeProject.id, nextQuestions)
  }

  function handleToggleReviewed(questionId, reviewed) {
    setQuestionMismatchReview(activeProject.id, questionId, reviewed)
  }

  function handleNavigateToQuestion(questionId) {
    navigate(`/questions?focus=${encodeURIComponent(questionId)}`)
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-[#142C45]">
                Mismatch Map — {activeProject.title}
              </h2>
              <StatusBadge variant="teal">Deterministic Comparison</StatusBadge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Compares each clarification question&apos;s developer assumption against the recorded
              client answer. Match/Mismatch detection, answer recording, and explicit developer
              approval remain strictly independent states.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/questions')}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-lg bg-[#218C83] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1a736b]"
          >
            <Sparkles className="h-3.5 w-3.5" />
            Manage Approvals in Questions
          </button>
        </div>
      </section>

      {/* Summary Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Total Comparisons"
          value={summary.totalComparisons}
          subtext="Clarification questions tracked"
          icon={GitCompare}
          accent="navy"
        />
        <MetricCard
          label="Matches"
          value={summary.matches}
          subtext="Aligned after normalization"
          icon={CheckCircle2}
          accent="teal"
          badge={<StatusBadge variant="success">Green</StatusBadge>}
        />
        <MetricCard
          label="Mismatches"
          value={summary.mismatches}
          subtext="Assumption vs. answer differ"
          icon={AlertTriangle}
          accent="rose"
          badge={<StatusBadge variant="danger">Red</StatusBadge>}
        />
        <MetricCard
          label="Awaiting Answers"
          value={summary.awaitingAnswers}
          subtext="No client answer recorded yet"
          icon={Clock}
          accent="amber"
          badge={<StatusBadge variant="warning">Amber</StatusBadge>}
        />
        <MetricCard
          label="Reviewed Mismatches"
          value={`${summary.reviewedMismatches} / ${summary.mismatches}`}
          subtext="Mismatches acknowledged by dev"
          icon={Eye}
          accent="blue"
        />
      </section>

      {/* Section 1: MISMATCH */}
      <section className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-rose-600" />
            <div>
              <h3 className="text-base font-semibold text-[#142C45]">
                1. MISMATCH
              </h3>
              <p className="text-xs text-slate-500">
                Developer assumption differs from the recorded client answer.
              </p>
            </div>
          </div>
          <StatusBadge variant="danger">{mismatches.length} Mismatch(es)</StatusBadge>
        </div>

        {mismatches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F5F7FA] p-6 text-center text-xs text-slate-500">
            No assumption mismatches detected.
          </div>
        ) : (
          <div className="space-y-4">
            {mismatches.map((comparison) => (
              <MismatchComparisonCard
                key={comparison.questionId}
                comparison={comparison}
                onUpdateAssumption={handleUpdateAssumption}
                onUpdateClientAnswer={handleUpdateClientAnswer}
                onToggleReviewed={handleToggleReviewed}
                onNavigateToQuestion={handleNavigateToQuestion}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 2: MATCH */}
      <section className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <div>
              <h3 className="text-base font-semibold text-[#142C45]">
                2. MATCH
              </h3>
              <p className="text-xs text-slate-500">
                Developer assumption and client answer match after trimming and case-insensitive
                normalization. Matches still require explicit developer approval to resolve.
              </p>
            </div>
          </div>
          <StatusBadge variant="success">{matches.length} Match(es)</StatusBadge>
        </div>

        {matches.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F5F7FA] p-6 text-center text-xs text-slate-500">
            No matching assumption/answer pairs yet.
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((comparison) => (
              <MismatchComparisonCard
                key={comparison.questionId}
                comparison={comparison}
                onUpdateAssumption={handleUpdateAssumption}
                onUpdateClientAnswer={handleUpdateClientAnswer}
                onToggleReviewed={handleToggleReviewed}
                onNavigateToQuestion={handleNavigateToQuestion}
              />
            ))}
          </div>
        )}
      </section>

      {/* Section 3: AWAITING ANSWER */}
      <section className="space-y-3 rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-amber-600" />
            <div>
              <h3 className="text-base font-semibold text-[#142C45]">
                3. AWAITING ANSWER
              </h3>
              <p className="text-xs text-slate-500">
                No client answer has been recorded yet.
              </p>
            </div>
          </div>
          <StatusBadge variant="warning">
            {awaitingAnswers.length} Awaiting Answer(s)
          </StatusBadge>
        </div>

        {awaitingAnswers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F5F7FA] p-6 text-center text-xs text-slate-500">
            All clarification questions have recorded client answers.
          </div>
        ) : (
          <div className="space-y-4">
            {awaitingAnswers.map((comparison) => (
              <MismatchComparisonCard
                key={comparison.questionId}
                comparison={comparison}
                onUpdateAssumption={handleUpdateAssumption}
                onUpdateClientAnswer={handleUpdateClientAnswer}
                onToggleReviewed={handleToggleReviewed}
                onNavigateToQuestion={handleNavigateToQuestion}
              />
            ))}
          </div>
        )}
      </section>

      {/* Edge-case section: ASSUMPTION NOT PROVIDED */}
      {missingAssumptions.length > 0 && (
        <section className="space-y-3 rounded-xl border border-amber-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <HelpCircle className="h-5 w-5 text-amber-600" />
              <div>
                <h3 className="text-base font-semibold text-[#142C45]">
                  Assumption Not Provided
                </h3>
                <p className="text-xs text-slate-500">
                  Client answer was recorded, but no initial developer assumption exists yet.
                </p>
              </div>
            </div>
            <StatusBadge variant="warning">
              {missingAssumptions.length} Item(s)
            </StatusBadge>
          </div>

          <div className="space-y-4">
            {missingAssumptions.map((comparison) => (
              <MismatchComparisonCard
                key={comparison.questionId}
                comparison={comparison}
                onUpdateAssumption={handleUpdateAssumption}
                onUpdateClientAnswer={handleUpdateClientAnswer}
                onToggleReviewed={handleToggleReviewed}
                onNavigateToQuestion={handleNavigateToQuestion}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
