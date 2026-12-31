import {
  AlertTriangle,
  ClipboardCheck,
  FileSearch,
  FolderPlus,
  GitBranch,
  HelpCircle,
  LayoutDashboard,
  ShieldAlert,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useScopeora } from '../hooks/useScopeora'
import { NAV_ITEMS } from '../utils/navigation'
import { StatusBadge } from './StatusBadge'

const ICON_MAP = {
  LayoutDashboard,
  FolderPlus,
  FileSearch,
  MessageSquareQuestion: HelpCircle,
  GitBranch,
  ShieldAlert,
  AlertTriangle,
  ClipboardCheck,
}

export function Sidebar({ isOpen, onClose }) {
  const { activeProject, health } = useScopeora()

  const healthVariant =
    health.status === 'connected'
      ? 'success'
      : health.status === 'checking'
        ? 'info'
        : 'danger'

  const healthLabel =
    health.status === 'connected'
      ? 'API Online'
      : health.status === 'checking'
        ? 'Checking API'
        : 'API Offline'

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#0B1B2E]/60 backdrop-blur-xs lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col bg-[#0B1B2E] text-white transition-transform duration-200 ease-out lg:static lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#142C45] ring-1 ring-white/15">
              <span className="text-lg font-bold tracking-tight text-[#218C83]">S</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-bold tracking-tight text-white">
                  Scopeora
                </span>
                <span className="rounded bg-[#218C83]/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#5eead4]">
                  MVP
                </span>
              </div>
              <p className="text-[11px] leading-tight text-slate-400">
                Ask What Is Expensive to Get Wrong.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
          <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Clarification Workspace
          </p>
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.icon] || LayoutDashboard
            return (
              <NavLink
                key={item.path}
                to={item.path}
                end={item.path === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-[#142C45] text-white shadow-xs ring-1 ring-white/10'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex min-w-0 items-center gap-3">
                      <Icon
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive
                            ? 'text-[#218C83]'
                            : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.phase === 'Phase 2' && (
                      <span className="ml-2 shrink-0 rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-slate-400">
                        P2
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            )
          })}
        </nav>

        {/* Bottom Workspace Status Card */}
        <div className="border-t border-white/10 p-4">
          <div className="rounded-xl bg-[#142C45] p-3.5 ring-1 ring-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active Project
              </span>
              <StatusBadge
                variant={healthVariant}
                dot
                pulse={health.status === 'checking'}
              >
                {healthLabel}
              </StatusBadge>
            </div>
            <p className="mt-2 truncate text-sm font-semibold text-white">
              {activeProject ? activeProject.title : 'No project selected'}
            </p>
            <p className="mt-0.5 truncate text-xs text-slate-400">
              {activeProject
                ? `Client: ${activeProject.clientName}`
                : 'Create a project to begin'}
            </p>
          </div>
        </div>
      </aside>
    </>
  )
}
