import { Menu, Plus, RefreshCw } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useScopeora } from '../hooks/useScopeora'
import { getRouteMeta } from '../utils/navigation'
import { StatusBadge } from './StatusBadge'

export function Topbar({ onMenuClick }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { projects, activeProjectId, setActiveProjectId, health, refreshHealth } =
    useScopeora()

  const meta = getRouteMeta(location.pathname)

  const badgeVariant =
    health.status === 'connected'
      ? 'success'
      : health.status === 'checking'
        ? 'info'
        : 'danger'

  const badgeText =
    health.status === 'connected'
      ? `Backend Connected${health.latencyMs !== null ? ` (${health.latencyMs}ms)` : ''}`
      : health.status === 'checking'
        ? 'Checking Backend...'
        : 'Backend Disconnected'

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/95 backdrop-blur-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="cursor-pointer rounded-lg border border-slate-200 p-2 text-[#142C45] hover:bg-slate-50 lg:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="min-w-0">
            <h1 className="truncate text-lg font-bold tracking-tight text-[#142C45] sm:text-xl">
              {meta.label}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 sm:block">
              {meta.subtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {projects.length > 0 && (
            <select
              aria-label="Active Project"
              value={activeProjectId || ''}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="max-w-48 cursor-pointer rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs font-medium text-[#142C45] outline-none focus:border-[#4169E1]"
            >
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.title}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-1.5">
            <StatusBadge
              variant={badgeVariant}
              dot
              pulse={health.status === 'checking'}
            >
              {badgeText}
            </StatusBadge>
            <button
              type="button"
              onClick={refreshHealth}
              title="Re-check GET /health"
              className="cursor-pointer rounded-lg border border-slate-200 p-1.5 text-slate-500 transition-colors hover:bg-slate-50 hover:text-[#142C45]"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  health.status === 'checking' ? 'animate-spin text-[#4169E1]' : ''
                }`}
              />
            </button>
          </div>

          <button
            type="button"
            onClick={() => navigate('/projects/new')}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[#218C83] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#1a736b]"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        </div>
      </div>
    </header>
  )
}
