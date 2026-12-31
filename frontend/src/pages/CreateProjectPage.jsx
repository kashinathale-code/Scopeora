import { useState } from 'react'
import { FolderPlus, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { StatusBadge } from '../components'
import { useScopeora } from '../hooks/useScopeora'
import { FRESHBITE_SAMPLE_PROJECT } from '../utils/samples'

export function CreateProjectPage() {
  const navigate = useNavigate()
  const { createProject } = useScopeora()

  const [title, setTitle] = useState('')
  const [clientName, setClientName] = useState('')
  const [estimatedBudget, setEstimatedBudget] = useState('')
  const [targetTimeline, setTargetTimeline] = useState('')
  const [clientMessages, setClientMessages] = useState('')
  const [developerNotes, setDeveloperNotes] = useState('')
  const [assumptionInput, setAssumptionInput] = useState('')
  const [assumptions, setAssumptions] = useState([])
  const [error, setError] = useState('')

  function handleAddAssumption() {
    const trimmed = assumptionInput.trim()
    if (!trimmed) return
    setAssumptions((prev) => [...prev, trimmed])
    setAssumptionInput('')
  }

  function handleRemoveAssumption(index) {
    setAssumptions((prev) => prev.filter((_, idx) => idx !== index))
  }

  function handleLoadFreshBiteSample() {
    setTitle(FRESHBITE_SAMPLE_PROJECT.title)
    setClientName(FRESHBITE_SAMPLE_PROJECT.clientName)
    setEstimatedBudget(FRESHBITE_SAMPLE_PROJECT.estimatedBudget)
    setTargetTimeline(FRESHBITE_SAMPLE_PROJECT.targetTimeline)
    setClientMessages(FRESHBITE_SAMPLE_PROJECT.clientMessages)
    setDeveloperNotes(FRESHBITE_SAMPLE_PROJECT.developerNotes)
    setAssumptions([...FRESHBITE_SAMPLE_PROJECT.assumptions])
    setError('')
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!title.trim()) {
      setError('Project title is required.')
      return
    }
    if (!clientMessages.trim()) {
      setError('Please paste the original client message thread to analyze.')
      return
    }

    setError('')
    createProject({
      title,
      clientName,
      estimatedBudget,
      targetTimeline,
      clientMessages,
      developerNotes,
      assumptions,
    })
    navigate('/analysis')
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#218C83]/10 text-[#218C83]">
              <FolderPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#142C45]">
                New Client Project Intake
              </h2>
              <p className="text-xs text-slate-500">
                Saved directly to Browser Local Storage for pre-development clarification.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleLoadFreshBiteSample}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#4169E1]/30 bg-[#4169E1]/10 px-3 py-1.5 text-xs font-semibold text-[#4169E1] transition-colors hover:bg-[#4169E1]/15"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Load FreshBite Sample
            </button>
            <StatusBadge variant="teal">Local Storage Persistence</StatusBadge>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="project-title"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Project Title *
              </label>
              <input
                id="project-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., B2B Client Onboarding Portal"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="client-name"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Client / Organization Name
              </label>
              <input
                id="client-name"
                type="text"
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g., Acme Logistics"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="estimated-budget"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Estimated Budget (Optional)
              </label>
              <input
                id="estimated-budget"
                type="text"
                value={estimatedBudget}
                onChange={(e) => setEstimatedBudget(e.target.value)}
                placeholder="e.g., $4,500"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
              />
            </div>

            <div>
              <label
                htmlFor="target-timeline"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Target Timeline (Optional)
              </label>
              <input
                id="target-timeline"
                type="text"
                value={targetTimeline}
                onChange={(e) => setTargetTimeline(e.target.value)}
                placeholder="e.g., 4 weeks"
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="client-messages"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Original Client Messages / Email / Brief *
            </label>
            <textarea
              id="client-messages"
              rows={6}
              value={clientMessages}
              onChange={(e) => setClientMessages(e.target.value)}
              placeholder="Paste the client's raw emails, Slack/WhatsApp messages, or discovery call notes here..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm leading-relaxed text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="developer-notes"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Developer Notes (Optional)
            </label>
            <textarea
              id="developer-notes"
              rows={3}
              value={developerNotes}
              onChange={(e) => setDeveloperNotes(e.target.value)}
              placeholder="Note technical constraints, stack choices, or integrations you suspect may expand scope..."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2.5 text-sm leading-relaxed text-[#142C45] outline-none focus:border-[#4169E1] focus:bg-white"
            />
          </div>

          {/* Assumptions Builder */}
          <div className="rounded-xl border border-slate-200/80 bg-[#F5F7FA] p-4">
            <label
              htmlFor="assumption-input"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Initial Developer Assumptions (Used for Mismatch Map)
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="assumption-input"
                type="text"
                value={assumptionInput}
                onChange={(e) => setAssumptionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleAddAssumption()
                  }
                }}
                placeholder="e.g., Client already has brand assets and Stripe keys ready"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1]"
              />
              <button
                type="button"
                onClick={handleAddAssumption}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#142C45] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B1B2E]"
              >
                <Plus className="h-4 w-4" />
                Add
              </button>
            </div>

            {assumptions.length > 0 && (
              <ul className="mt-3 space-y-2">
                {assumptions.map((item, idx) => (
                  <li
                    key={`${item}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#142C45]"
                  >
                    <span>{item}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveAssumption(idx)}
                      aria-label="Remove assumption"
                      className="cursor-pointer rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#142C45] transition-colors hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="cursor-pointer rounded-lg bg-[#218C83] px-5 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1a736b]"
            >
              Save Project & Open Workspace
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
