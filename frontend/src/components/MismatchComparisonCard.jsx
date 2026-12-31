import { useState } from 'react'
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Pencil,
  Save,
  X,
} from 'lucide-react'
import { StatusBadge } from './StatusBadge'
import { MISMATCH_STATUS } from '../utils/mismatch'

const COMPARISON_META = {
  [MISMATCH_STATUS.MATCH]: {
    label: 'MATCH',
    variant: 'success',
    border: 'border-emerald-200 bg-emerald-50/40',
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
  },
  [MISMATCH_STATUS.MISMATCH]: {
    label: 'MISMATCH',
    variant: 'danger',
    border: 'border-rose-200 bg-rose-50/40',
    icon: AlertTriangle,
    iconClass: 'text-rose-600',
  },
  [MISMATCH_STATUS.AWAITING_ANSWER]: {
    label: 'AWAITING ANSWER',
    variant: 'warning',
    border: 'border-amber-200 bg-amber-50/40',
    icon: Clock,
    iconClass: 'text-amber-600',
  },
  [MISMATCH_STATUS.ASSUMPTION_NOT_PROVIDED]: {
    label: 'ASSUMPTION NOT PROVIDED',
    variant: 'warning',
    border: 'border-amber-200 bg-amber-50/40',
    icon: AlertTriangle,
    iconClass: 'text-amber-600',
  },
}

const APPROVAL_LABELS = {
  unanswered: { label: 'Approval: Unanswered', variant: 'neutral' },
  pending_review: { label: 'Approval: Pending Review', variant: 'warning' },
  approved: { label: 'Approval: Approved', variant: 'success' },
  needs_followup: { label: 'Approval: Needs Follow-up', variant: 'danger' },
  skipped: { label: 'Approval: Skipped', variant: 'info' },
}

export function MismatchComparisonCard({
  comparison,
  onUpdateAssumption,
  onUpdateClientAnswer,
  onToggleReviewed,
  onNavigateToQuestion,
}) {
  const [editingAssumption, setEditingAssumption] = useState(false)
  const [assumptionDraft, setAssumptionDraft] = useState(
    comparison.developerAssumption || ''
  )

  const [editingAnswer, setEditingAnswer] = useState(false)
  const [answerDraft, setAnswerDraft] = useState(comparison.clientAnswer || '')

  const meta =
    COMPARISON_META[comparison.comparisonStatus] ||
    COMPARISON_META[MISMATCH_STATUS.AWAITING_ANSWER]
  const StatusIcon = meta.icon
  const approvalMeta =
    APPROVAL_LABELS[comparison.resolutionStatus] || APPROVAL_LABELS.unanswered

  function handleSaveAssumption() {
    onUpdateAssumption(comparison.questionId, assumptionDraft)
    setEditingAssumption(false)
  }

  function handleSaveAnswer() {
    onUpdateClientAnswer(comparison.questionId, answerDraft)
    setEditingAnswer(false)
  }

  return (
    <article
      className={`rounded-xl border p-5 shadow-xs transition-colors ${meta.border}`}
    >
      {/* Card Header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200/70 pb-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-[#142C45] px-2 py-0.5 text-xs font-bold text-white">
              {comparison.questionId}
            </span>
            <span className="rounded-md bg-white px-2 py-0.5 text-xs font-semibold text-[#4169E1] ring-1 ring-slate-200">
              {comparison.requirementName}
              {comparison.relatedRequirementId &&
              comparison.requirementName !== comparison.relatedRequirementId
                ? ` (${comparison.relatedRequirementId})`
                : ''}
            </span>
            <StatusBadge variant={meta.variant} dot>
              <StatusIcon className={`h-3 w-3 ${meta.iconClass}`} />
              {meta.label}
            </StatusBadge>
            <StatusBadge variant={comparison.reviewed ? 'teal' : 'neutral'}>
              {comparison.reviewed ? 'Reviewed' : 'Not Reviewed'}
            </StatusBadge>
            <StatusBadge variant={approvalMeta.variant}>
              {approvalMeta.label}
            </StatusBadge>
          </div>
          <h4 className="mt-2.5 text-sm font-semibold text-[#142C45]">
            {comparison.question}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onToggleReviewed(comparison.questionId, !comparison.reviewed)
            }
            className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              comparison.reviewed
                ? 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                : 'border-[#218C83]/40 bg-white text-[#218C83] hover:bg-teal-50'
            }`}
          >
            {comparison.reviewed ? (
              <>
                <EyeOff className="h-3.5 w-3.5" />
                Mark as Not Reviewed
              </>
            ) : (
              <>
                <Eye className="h-3.5 w-3.5" />
                Mark as Reviewed
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onNavigateToQuestion(comparison.questionId)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#142C45] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B1B2E]"
          >
            Open Question
            <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Side-by-Side Comparison */}
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Developer Assumption */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Developer Initial Assumption
            </span>
            {!editingAssumption && (
              <button
                type="button"
                onClick={() => {
                  setAssumptionDraft(comparison.developerAssumption || '')
                  setEditingAssumption(true)
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-[#4169E1] hover:bg-blue-50"
              >
                <Pencil className="h-3 w-3" />
                Edit Assumption
              </button>
            )}
          </div>

          {editingAssumption ? (
            <div className="mt-2 space-y-2">
              <textarea
                rows={2}
                value={assumptionDraft}
                onChange={(e) => setAssumptionDraft(e.target.value)}
                placeholder="Enter developer's initial assumption..."
                className="w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAssumption(false)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveAssumption}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#218C83] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  <Save className="h-3.5 w-3.5" />
                  Save Assumption
                </button>
              </div>
            </div>
          ) : (
            <p
              className={`mt-2 text-sm leading-relaxed ${
                comparison.developerAssumption &&
                comparison.developerAssumption.trim()
                  ? 'font-medium text-[#142C45]'
                  : 'italic text-slate-400'
              }`}
            >
              {comparison.developerAssumption &&
              comparison.developerAssumption.trim()
                ? comparison.developerAssumption
                : 'Assumption not provided'}
            </p>
          )}
        </div>

        {/* Recorded Client Answer */}
        <div className="rounded-xl border border-slate-200/80 bg-white p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Recorded Client Answer
            </span>
            {!editingAnswer && (
              <button
                type="button"
                onClick={() => {
                  setAnswerDraft(comparison.clientAnswer || '')
                  setEditingAnswer(true)
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-[#4169E1] hover:bg-blue-50"
              >
                <Pencil className="h-3 w-3" />
                Edit Client Answer
              </button>
            )}
          </div>

          {editingAnswer ? (
            <div className="mt-2 space-y-2">
              <textarea
                rows={2}
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                placeholder="Record client's exact answer (sets approval to Pending Review)..."
                className="w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingAnswer(false)}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600"
                >
                  <X className="h-3.5 w-3.5" />
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveAnswer}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#4169E1] px-2.5 py-1 text-xs font-semibold text-white"
                >
                  <Check className="h-3.5 w-3.5" />
                  Save Answer
                </button>
              </div>
            </div>
          ) : (
            <p
              className={`mt-2 text-sm leading-relaxed ${
                comparison.clientAnswer && comparison.clientAnswer.trim()
                  ? 'font-medium text-[#142C45]'
                  : 'italic text-amber-700'
              }`}
            >
              {comparison.clientAnswer && comparison.clientAnswer.trim()
                ? comparison.clientAnswer
                : 'Awaiting client answer'}
            </p>
          )}
        </div>
      </div>
    </article>
  )
}
