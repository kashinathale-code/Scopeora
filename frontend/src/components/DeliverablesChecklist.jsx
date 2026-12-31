import { useState } from 'react'
import { Check, CheckSquare, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  CHECKLIST_STATUSES,
  computeChecklistStats,
  createChecklistItem,
  toggleChecklistItemCompletion,
  updateChecklistItemStatus,
} from '../utils/brief'
import { StatusBadge } from './StatusBadge'

const STATUS_BADGE = {
  Pending: 'neutral',
  'In Progress': 'warning',
  Completed: 'success',
}

export function DeliverablesChecklist({ items = [], onChange }) {
  const [newTitle, setNewTitle] = useState('')
  const [newDescription, setNewDescription] = useState('')
  const [newStatus, setNewStatus] = useState('Pending')

  const [editingId, setEditingId] = useState(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')

  const stats = computeChecklistStats(items)

  function handleAdd(e) {
    e.preventDefault()
    if (!newTitle.trim()) return
    const nextItem = createChecklistItem({
      title: newTitle,
      description: newDescription,
      status: newStatus,
    })
    onChange([...items, nextItem])
    setNewTitle('')
    setNewDescription('')
    setNewStatus('Pending')
  }

  function handleToggle(id) {
    onChange(
      items.map((item) =>
        item.id === id ? toggleChecklistItemCompletion(item) : item
      )
    )
  }

  function handleStatusChange(id, nextStatus) {
    onChange(
      items.map((item) =>
        item.id === id ? updateChecklistItemStatus(item, nextStatus) : item
      )
    )
  }

  function handleStartEdit(item) {
    setEditingId(item.id)
    setEditTitle(item.title)
    setEditDescription(item.description || '')
  }

  function handleSaveEdit(id) {
    if (!editTitle.trim()) return
    onChange(
      items.map((item) =>
        item.id === id
          ? {
              ...item,
              title: editTitle.trim(),
              description: editDescription.trim(),
            }
          : item
      )
    )
    setEditingId(null)
  }

  function handleDelete(id) {
    onChange(items.filter((item) => item.id !== id))
  }

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#218C83]/10 text-[#218C83]">
            <CheckSquare className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[#142C45]">
              Deliverables Checklist
            </h3>
            <p className="text-xs text-slate-500">
              Track agreed project deliverables. Items start as Pending and update immediately in
              Local Storage.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant="navy">Total: {stats.totalDeliverables}</StatusBadge>
          <StatusBadge variant="success">Completed: {stats.completedItems}</StatusBadge>
          <StatusBadge variant="warning">Pending: {stats.pendingItems}</StatusBadge>
          <StatusBadge variant="teal">{stats.completionPercentage}% Done</StatusBadge>
        </div>
      </div>

      {/* Completion Progress Bar */}
      <div className="mt-4">
        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-[#218C83] transition-all duration-300"
            style={{ width: `${stats.completionPercentage}%` }}
          />
        </div>
      </div>

      {/* Add New Checklist Item */}
      <form
        onSubmit={handleAdd}
        className="mt-5 rounded-xl border border-slate-200/80 bg-[#F5F7FA] p-4"
      >
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
          Add Deliverable Item
        </p>
        <div className="mt-2.5 grid grid-cols-1 gap-3 md:grid-cols-4">
          <input
            type="text"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder="Deliverable title (e.g., Deployed Staging Environment)"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1]"
          />
          <input
            type="text"
            value={newDescription}
            onChange={(e) => setNewDescription(e.target.value)}
            placeholder="Short description or acceptance criteria..."
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-[#142C45] outline-none focus:border-[#4169E1] md:col-span-2"
          />
          <div className="flex gap-2">
            <select
              aria-label="New deliverable status"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-[#142C45] outline-none focus:border-[#4169E1]"
            >
              {CHECKLIST_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#142C45] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0B1B2E]"
            >
              <Plus className="h-4 w-4" />
              Add Item
            </button>
          </div>
        </div>
      </form>

      {/* Checklist Items */}
      {items.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F5F7FA] p-8 text-center text-sm text-slate-500">
          No deliverables added yet. Generate a brief to seed confirmed deliverables or add items
          manually above.
        </div>
      ) : (
        <div className="mt-4 space-y-2.5">
          {items.map((item) => {
            const isEditing = editingId === item.id
            const isDone = Boolean(item.completed || item.status === 'Completed')
            return (
              <div
                key={item.id}
                className={`rounded-xl border p-4 transition-colors ${
                  isDone
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200/80 bg-[#F5F7FA]'
                }`}
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-[#142C45] outline-none focus:border-[#4169E1]"
                    />
                    <input
                      type="text"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Description..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none focus:border-[#4169E1]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600"
                      >
                        <X className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSaveEdit(item.id)}
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#218C83] px-2.5 py-1 text-xs font-semibold text-white"
                      >
                        <Check className="h-3.5 w-3.5" />
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="flex min-w-0 items-start gap-3">
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => handleToggle(item.id)}
                        aria-label={`Mark ${item.title} completed`}
                        className="mt-0.5 h-4 w-4 cursor-pointer rounded border-slate-300 accent-[#218C83]"
                      />
                      <div className="min-w-0">
                        <p
                          className={`text-sm font-semibold ${
                            isDone
                              ? 'text-slate-500 line-through'
                              : 'text-[#142C45]'
                          }`}
                        >
                          {item.title}
                        </p>
                        {item.description && (
                          <p className="mt-0.5 text-xs text-slate-600">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <StatusBadge variant={STATUS_BADGE[item.status] || 'neutral'}>
                        {item.status}
                      </StatusBadge>
                      <select
                        aria-label={`Status for ${item.title}`}
                        value={item.status}
                        onChange={(e) => handleStatusChange(item.id, e.target.value)}
                        className="cursor-pointer rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#142C45] outline-none focus:border-[#4169E1]"
                      >
                        {CHECKLIST_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleStartEdit(item)}
                        aria-label={`Edit ${item.title}`}
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-[#142C45]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
