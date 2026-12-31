import { useEffect, useState } from 'react'
import {
  Check,
  Clock,
  HelpCircle,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  SkipForward,
  Trash2,
} from 'lucide-react'
import { StatusBadge } from './StatusBadge'

const STATUS_META = {
  unanswered: { label: 'Unanswered', variant: 'neutral' },
  pending_review: { label: 'Pending Review', variant: 'warning' },
  approved: { label: 'Approved (Resolved)', variant: 'success' },
  needs_followup: { label: 'Needs Follow-up', variant: 'danger' },
  skipped: { label: 'Skipped (Unresolved)', variant: 'info' },
}

const PRIORITY_BADGE = {
  High: 'danger',
  Medium: 'warning',
  Low: 'teal',
}

export function ClarificationQuestionCard({ question, onChange }) {
  const [answerDraft, setAnswerDraft] = useState(question.client_answer || '')
  const [newOptionInput, setNewOptionInput] = useState('')

  useEffect(() => {
    setAnswerDraft(question.client_answer || '')
  }, [question.id, question.client_answer])

  const statusMeta = STATUS_META[question.resolution_status] || STATUS_META.unanswered
  const expectedHours =
    typeof question.expected_rework_hours === 'number'
      ? question.expected_rework_hours
      : Number(
          ((question.probability_wrong ?? 0) * (question.change_hours ?? 0)).toFixed(2)
        )
  const priorityLabel =
    question.priority_level ||
    (expectedHours >= 8 ? 'High' : expectedHours >= 3 ? 'Medium' : 'Low')

  const isResolved = question.resolution_status === 'approved'
  const isSkipped = question.resolution_status === 'skipped'
  const hasUnsavedDraft = answerDraft !== (question.client_answer || '')

  function handleSaveAnswer(customText = answerDraft) {
    // Saving a client answer must NOT automatically approve it.
    const nextStatus = customText.trim() ? 'pending_review' : 'unanswered'
    onChange({
      ...question,
      client_answer: customText,
      resolution_status: nextStatus,
    })
  }

  function handleOptionTextChange(index, nextValue) {
    const nextOptions = [...(question.suggested_answer_options || [])]
    nextOptions[index] = nextValue
    onChange({ ...question, suggested_answer_options: nextOptions })
  }

  function handleAddOption() {
    const trimmed = newOptionInput.trim()
    if (!trimmed) return
    onChange({
      ...question,
      suggested_answer_options: [...(question.suggested_answer_options || []), trimmed],
    })
    setNewOptionInput('')
  }

  function handleRemoveOption(index) {
    const nextOptions = (question.suggested_answer_options || []).filter(
      (_, idx) => idx !== index
    )
    onChange({ ...question, suggested_answer_options: nextOptions })
  }

  function handleProbabilityChange(rawValue) {
    const num = Number(rawValue)
    if (Number.isNaN(num)) return
    const clamped = Math.max(0, Math.min(1, num))
    onChange({ ...question, probability_wrong: clamped })
  }

  function handleChangeHoursChange(rawValue) {
    const num = Number(rawValue)
    if (Number.isNaN(num)) return
    const clamped = Math.max(0, num)
    onChange({ ...question, change_hours: clamped })
  }

  function handleReopen() {
    const reopenedStatus = (question.client_answer || '').trim()
      ? 'pending_review'
      : 'unanswered'
    onChange({ ...question, resolution_status: reopenedStatus })
  }

  return (
    <div
      className={`rounded-xl border bg-white p-5 shadow-xs ${
        isResolved ? 'border-emerald-200/80' : 'border-slate-200/80'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-[#142C45] px-2 py-0.5 text-xs font-bold text-white">
            {question.id}
          </span>
          {question.related_requirement_id && (
            <span className="rounded-md bg-[#4169E1]/10 px-2 py-0.5 text-xs font-semibold text-[#4169E1]">
              Target: {question.related_requirement_id}
            </span>
          )}
          <StatusBadge variant={statusMeta.variant} dot>
            {statusMeta.label}
          </StatusBadge>
          <StatusBadge variant={PRIORITY_BADGE[priorityLabel] || 'neutral'}>
            {priorityLabel} Priority
          </StatusBadge>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <label className="inline-flex items-center gap-1 rounded bg-[#F5F7FA] px-2 py-1 font-medium text-[#142C45]">
            <span>P(Wrong):</span>
            <input
              type="number"
              min="0"
              max="1"
              step="0.05"
              aria-label={`Probability wrong for ${question.id}`}
              value={question.probability_wrong ?? 0}
              onChange={(e) => handleProbabilityChange(e.target.value)}
              className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right text-xs font-semibold text-[#142C45]"
            />
          </label>
          <label className="inline-flex items-center gap-1 rounded bg-[#F5F7FA] px-2 py-1 font-medium text-[#142C45]">
            <span>Change hrs:</span>
            <input
              type="number"
              min="0"
              step="0.5"
              aria-label={`Change hours for ${question.id}`}
              value={question.change_hours ?? 0}
              onChange={(e) => handleChangeHoursChange(e.target.value)}
              className="w-16 rounded border border-slate-200 bg-white px-1.5 py-0.5 text-right text-xs font-semibold text-[#142C45]"
            />
          </label>
          <span className="rounded bg-amber-50 px-2.5 py-1 font-semibold text-amber-800">
            Exp. Rework: {expectedHours.toFixed(2)}h
          </span>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Clarification Question (Editable)
          </label>
          <input
            type="text"
            value={question.question}
            onChange={(e) => onChange({ ...question, question: e.target.value })}
            className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm font-medium text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Explanation (Why Expensive If Wrong)
            </label>
            <input
              type="text"
              value={question.explanation || ''}
              onChange={(e) => onChange({ ...question, explanation: e.target.value })}
              placeholder="Explain the rework or scope impact if left unclarified..."
              className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#4169E1] focus:bg-white"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Developer Assumption If Unasked
            </label>
            <input
              type="text"
              value={question.developer_assumption || ''}
              onChange={(e) =>
                onChange({ ...question, developer_assumption: e.target.value })
              }
              placeholder="What might a developer assume incorrectly?"
              className="mt-1 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-xs text-slate-700 outline-none focus:border-[#4169E1] focus:bg-white"
            />
          </div>
        </div>

        {/* Editable Suggested Answer Options */}
        <div className="rounded-lg border border-slate-200/80 bg-[#F5F7FA] p-3">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <HelpCircle className="h-3.5 w-3.5 text-[#218C83]" />
            Suggested Answer Options (Editable — click Use to fill answer draft)
          </p>
          <div className="mt-2 space-y-2">
            {(question.suggested_answer_options || []).map((option, idx) => (
              <div key={`${question.id}-opt-${idx}`} className="flex items-center gap-2">
                <input
                  type="text"
                  value={option}
                  onChange={(e) => handleOptionTextChange(idx, e.target.value)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#142C45] outline-none focus:border-[#4169E1]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setAnswerDraft(option)
                    handleSaveAnswer(option)
                  }}
                  className="cursor-pointer rounded-lg border border-[#218C83]/30 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#218C83] hover:bg-teal-50"
                >
                  Use & Save
                </button>
                <button
                  type="button"
                  aria-label="Remove answer option"
                  onClick={() => handleRemoveOption(idx)}
                  className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                value={newOptionInput}
                onChange={(e) => setNewOptionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddOption()
                  }
                }}
                placeholder="Add suggested answer option..."
                className="flex-1 rounded-lg border border-dashed border-slate-300 bg-white px-2.5 py-1.5 text-xs text-[#142C45] outline-none focus:border-[#4169E1]"
              />
              <button
                type="button"
                onClick={handleAddOption}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#142C45] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0B1B2E]"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Option
              </button>
            </div>
          </div>
        </div>

        {/* Client Answer Input + Save Action */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <MessageSquare className="h-3.5 w-3.5 text-[#4169E1]" />
              Client Answer (Saving sets Pending Review; requires explicit approval)
            </label>
            {hasUnsavedDraft && (
              <span className="text-[11px] font-semibold text-amber-700">
                Unsaved answer draft
              </span>
            )}
          </div>
          <div className="mt-1 flex flex-col gap-2 sm:flex-row">
            <textarea
              rows={2}
              value={answerDraft}
              onChange={(e) => setAnswerDraft(e.target.value)}
              placeholder="Enter custom client answer or pick a suggested option above..."
              className="flex-1 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
            />
            <button
              type="button"
              onClick={() => handleSaveAnswer(answerDraft)}
              className="inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 self-start rounded-lg bg-[#4169E1] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#3457c2]"
            >
              <Save className="h-3.5 w-3.5" />
              Save Answer
            </button>
          </div>
        </div>

        {/* Workflow Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
            <Clock className="h-3.5 w-3.5" />
            {isResolved
              ? 'Approved: excluded from Hours-at-Risk until reopened.'
              : 'Open decision: included in Hours-at-Risk until explicitly approved.'}
          </span>

          <div className="flex flex-wrap items-center gap-2">
            {isResolved || isSkipped ? (
              <button
                type="button"
                onClick={handleReopen}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reopen Question
              </button>
            ) : null}

            {!isResolved && (
              <>
                <button
                  type="button"
                  disabled={!answerDraft.trim() && !(question.client_answer || '').trim()}
                  onClick={() =>
                    onChange({
                      ...question,
                      client_answer: answerDraft,
                      resolution_status: 'approved',
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#218C83] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1a736b] disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Check className="h-3.5 w-3.5" />
                  Approve Answer
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...question,
                      client_answer: answerDraft,
                      resolution_status: 'needs_followup',
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Needs Follow-up
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...question,
                      client_answer: answerDraft,
                      resolution_status: 'skipped',
                    })
                  }
                  className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  Skip Question
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
