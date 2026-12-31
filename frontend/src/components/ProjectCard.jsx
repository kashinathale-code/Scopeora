import { ArrowRight, Calendar, FileText, Trash2, User } from 'lucide-react'
import { StatusBadge } from './StatusBadge'

export function ProjectCard({
  project,
  isActive = false,
  onSelect,
  onOpenAnalysis,
  onDelete,
}) {
  const createdDate = project.createdAt
    ? new Date(project.createdAt).toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Recently'

  return (
    <div
      className={`flex flex-col justify-between rounded-xl border bg-white p-5 shadow-xs transition-all hover:shadow-sm ${
        isActive
          ? 'border-[#218C83] ring-2 ring-[#218C83]/15'
          : 'border-slate-200/80'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-base font-semibold text-[#142C45]">
              {project.title}
            </h3>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <User className="h-3.5 w-3.5 text-slate-400" />
                {project.clientName}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5 text-slate-400" />
                {createdDate}
              </span>
            </div>
          </div>
          <StatusBadge variant={isActive ? 'teal' : 'neutral'} dot={isActive}>
            {isActive ? 'Active' : 'Saved Draft'}
          </StatusBadge>
        </div>

        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-slate-600">
          {project.clientMessages}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
            <FileText className="h-3.5 w-3.5 text-[#4169E1]" />
            {project.clientMessages.length} chars input
          </span>
          <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
            {project.assumptions?.length || 0} assumptions
          </span>
          {project.estimatedBudget && (
            <span className="rounded-md bg-slate-100 px-2 py-1 font-medium text-slate-700">
              Budget: {project.estimatedBudget}
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelect?.(project.id)}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              isActive
                ? 'bg-[#218C83]/10 text-[#218C83]'
                : 'bg-slate-100 text-[#142C45] hover:bg-slate-200'
            }`}
          >
            {isActive ? 'Selected' : 'Set Active'}
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(project.id)}
            aria-label={`Delete ${project.title}`}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => onOpenAnalysis?.(project.id)}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#142C45] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0B1B2E]"
        >
          Open Workspace
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}
