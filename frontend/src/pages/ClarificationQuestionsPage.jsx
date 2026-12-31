import { useEffect, useState } from 'react'
import { HelpCircle, Plus, ShieldAlert, Sparkles } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ClarificationQuestionCard,
  EmptyState,
  ErrorState,
  HoursAtRiskMeter,
  StatusBadge,
} from '../components'
import { useScopeora } from '../hooks/useScopeora'

export function ClarificationQuestionsPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const focusedQuestionId = searchParams.get('focus')
  const { activeProject, recalculateQuestionsRisk, riskSync } = useScopeora()

  const [statusFilter, setStatusFilter] = useState('all')
  const [newQuestionText, setNewQuestionText] = useState('')
  const [newAssumption, setNewAssumption] = useState('')
  const [newTargetId, setNewTargetId] = useState('')

  const analysis = activeProject?.analysis || null
  const questions = analysis?.clarification_questions || []

  useEffect(() => {
    if (activeProject && questions.length > 0 && !activeProject.riskSummary) {
      recalculateQuestionsRisk(activeProject.id, questions)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeProject?.id])

  useEffect(() => {
    if (!focusedQuestionId) return
    const target = document.getElementById(`question-card-${focusedQuestionId}`)
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [focusedQuestionId, questions.length])

  if (!activeProject) {
    return (
      <EmptyState
        icon={HelpCircle}
        title="No active project selected"
        description="Select or create a project before reviewing clarification questions."
        actionLabel="Create New Project"
        onAction={() => navigate('/projects/new')}
      />
    )
  }

  const filteredQuestions =
    statusFilter === 'all'
      ? questions
      : questions.filter((q) => q.resolution_status === statusFilter)

  function handleQuestionChange(updated) {
    if (!analysis) return
    const next = questions.map((q) => (q.id === updated.id ? updated : q))
    recalculateQuestionsRisk(activeProject.id, next)
  }

  function handleAddManualQuestion(e) {
    e.preventDefault()
    if (!newQuestionText.trim()) return

    const baseAnalysis = analysis || {
      status: 'ok',
      project_id: activeProject.id,
      project_title: activeProject.title,
      original_client_message: activeProject.clientMessages,
      confirmed: [],
      unclear: [],
      missing: [],
      clarification_questions: [],
      evidence_summary: {
        total_requirements: 0,
        valid_count: 0,
        invalid_count: 0,
        has_invalid_evidence: false,
        flagged_requirement_ids: [],
      },
      model_used: 'manual_fallback',
      analyzed_at: new Date().toISOString(),
    }

    const nextQuestion = {
      id: `Q-${questions.length + 1}`,
      question: newQuestionText.trim(),
      explanation: '',
      related_requirement_id: newTargetId.trim() || 'MANUAL',
      developer_assumption: newAssumption.trim(),
      suggested_answer_options: [],
      client_answer: '',
      resolution_status: 'unanswered',
      probability_wrong: 0.5,
      change_hours: 4.0,
      expected_rework_hours: 2.0,
    }

    recalculateQuestionsRisk(
      activeProject.id,
      [...questions, nextQuestion],
      baseAnalysis
    )

    setNewQuestionText('')
    setNewAssumption('')
    setNewTargetId('')
  }

  return (
    <div className="space-y-6">
      <HoursAtRiskMeter
        riskSummary={activeProject.riskSummary}
        loading={riskSync.loading}
        onRecalculate={() => recalculateQuestionsRisk(activeProject.id, questions)}
      />

      {riskSync.error && (
        <ErrorState
          title="Risk Recalculation Error"
          message={riskSync.error}
          onRetry={() => recalculateQuestionsRisk(activeProject.id, questions)}
        />
      )}

      <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#142C45]">
                Clarification Queue — {activeProject.title}
              </h2>
              <StatusBadge variant={questions.length > 0 ? 'teal' : 'neutral'}>
                {questions.length} Question(s)
              </StatusBadge>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Edit questions, options, assumptions, and risk estimates. Saving an answer moves it
              to Pending Review until explicitly approved.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter clarification questions by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="cursor-pointer rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs font-medium text-[#142C45] outline-none focus:border-[#4169E1]"
            >
              <option value="all">All Statuses</option>
              <option value="unanswered">Unanswered</option>
              <option value="pending_review">Pending Review</option>
              <option value="needs_followup">Needs Follow-up</option>
              <option value="skipped">Skipped (Unresolved)</option>
              <option value="approved">Approved (Resolved)</option>
            </select>
            <button
              type="button"
              onClick={() => navigate('/risk')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#142C45] transition-colors hover:bg-slate-50"
            >
              <ShieldAlert className="h-3.5 w-3.5 text-[#4169E1]" />
              Risk Dashboard
            </button>
            <button
              type="button"
              onClick={() => navigate('/analysis')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#218C83] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1a736b]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Requirements Analysis
            </button>
          </div>
        </div>
      </section>

      {/* Manual Question Adder */}
      <form
        onSubmit={handleAddManualQuestion}
        className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs"
      >
        <h3 className="text-sm font-semibold text-[#142C45]">
          Add Custom Clarification Question
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-4">
          <input
            type="text"
            value={newQuestionText}
            onChange={(e) => setNewQuestionText(e.target.value)}
            placeholder="Write a clarification question for the client..."
            className="rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white md:col-span-2"
          />
          <input
            type="text"
            value={newAssumption}
            onChange={(e) => setNewAssumption(e.target.value)}
            placeholder="Developer assumption if unasked"
            className="rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={newTargetId}
              onChange={(e) => setNewTargetId(e.target.value)}
              placeholder="Req ID (e.g. M-2)"
              className="w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
            />
            <button
              type="submit"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#142C45] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B1B2E]"
            >
              <Plus className="h-4 w-4" />
              Add
            </button>
          </div>
        </div>
      </form>

      {filteredQuestions.length === 0 ? (
        <EmptyState
          icon={HelpCircle}
          title="No clarification questions to display"
          description={
            questions.length === 0
              ? 'Run requirement extraction on the Requirements Analysis page or add a custom question above.'
              : 'No questions match the selected resolution status filter.'
          }
          actionLabel={questions.length === 0 ? 'Go to Requirements Analysis' : 'Reset Filter'}
          onAction={() =>
            questions.length === 0 ? navigate('/analysis') : setStatusFilter('all')
          }
        />
      ) : (
        <div className="space-y-4">
          {filteredQuestions.map((question) => (
            <div
              key={question.id}
              id={`question-card-${question.id}`}
              className={
                focusedQuestionId === question.id
                  ? 'rounded-2xl ring-2 ring-[#4169E1] ring-offset-2'
                  : ''
              }
            >
              <ClarificationQuestionCard
                question={question}
                onChange={handleQuestionChange}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
