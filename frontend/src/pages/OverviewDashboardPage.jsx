import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Cpu,
  FolderKanban,
  FolderPlus,
  Layers,
  RefreshCw,
  Server,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  ProjectCard,
  StatusBadge,
} from '../components'
import { useScopeora } from '../hooks/useScopeora'
import { API_BASE_URL } from '../services/api'
import { NAV_ITEMS } from '../utils/navigation'

export function OverviewDashboardPage() {
  const navigate = useNavigate()
  const {
    projects,
    activeProject,
    activeProjectId,
    setActiveProjectId,
    deleteProject,
    health,
    refreshHealth,
  } = useScopeora()

  const isConnected = health.status === 'connected'
  const isChecking = health.status === 'checking'

  function handleOpenWorkspace(projectId) {
    setActiveProjectId(projectId)
    navigate('/analysis')
  }

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-[#0B1B2E] via-[#142C45] to-[#1a3a59] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <StatusBadge variant="teal" className="border-teal-400/30 bg-[#218C83]/20 text-[#5eead4]">
              Phase 1 Foundation & Connectivity
            </StatusBadge>
            <h2 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
              Ask What Is Expensive to Get Wrong.
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Capture raw client threads and developer assumptions in Browser Local Storage,
              verify live FastAPI connectivity, and prepare projects for Phase 2 AI analysis
              and deterministic risk scoring.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/projects/new')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#218C83] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1a736b]"
            >
              <FolderPlus className="h-4 w-4" />
              Create New Project
            </button>
            <button
              type="button"
              onClick={refreshHealth}
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/15"
            >
              <RefreshCw className={`h-4 w-4 ${isChecking ? 'animate-spin' : ''}`} />
              Test GET /health
            </button>
          </div>
        </div>
      </section>

      {/* Top Metrics */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Backend API Status"
          value={isConnected ? 'Online' : isChecking ? 'Checking...' : 'Offline'}
          subtext={
            isConnected
              ? `GET /health responded in ${health.latencyMs}ms`
              : API_BASE_URL
          }
          icon={Server}
          accent={isConnected ? 'teal' : 'rose'}
          badge={
            <StatusBadge
              variant={isConnected ? 'success' : isChecking ? 'info' : 'danger'}
              dot
              pulse={isChecking}
            >
              {isConnected ? '200 OK' : isChecking ? 'Polling' : 'Unreachable'}
            </StatusBadge>
          }
        />
        <MetricCard
          label="Local Projects"
          value={projects.length}
          subtext="Persisted in Browser Local Storage"
          icon={FolderKanban}
          accent="blue"
          badge={<StatusBadge variant="info">No DB MVP</StatusBadge>}
        />
        <MetricCard
          label="Active Hours-at-Risk"
          value={
            activeProject?.riskSummary
              ? `${activeProject.riskSummary.total_hours_at_risk.toFixed(1)}h`
              : '--'
          }
          subtext={
            activeProject?.riskSummary
              ? `${activeProject.riskSummary.open_decisions_count} open decision(s) remaining`
              : 'Run AI analysis to compute rework risk'
          }
          icon={Layers}
          accent="navy"
        />
        <MetricCard
          label="Engine Readiness"
          value={health.data?.gemini_configured ? 'AI + Risk' : 'Key Needed'}
          subtext="Extraction, Evidence & Risk Engine active"
          icon={Cpu}
          accent="teal"
          badge={
            <StatusBadge variant={health.data?.gemini_configured ? 'teal' : 'warning'}>
              {health.data?.gemini_configured ? 'Gemini Set' : 'No API Key'}
            </StatusBadge>
          }
        />
      </section>

      {/* Live Backend Connectivity Panel */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#4169E1]/10 text-[#4169E1]">
              <Activity className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-[#142C45]">
                Backend Connectivity & Health Telemetry
              </h3>
              <p className="text-xs text-slate-500">
                Live response from <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[#142C45]">GET {API_BASE_URL}/health</code>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={refreshHealth}
            disabled={isChecking}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#142C45] transition-colors hover:bg-slate-200/70 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`} />
            Refresh Health
          </button>
        </div>

        <div className="mt-4">
          {isChecking && !health.data && (
            <LoadingState
              title="Connecting to FastAPI backend..."
              description={`Requesting ${API_BASE_URL}/health`}
            />
          )}

          {health.status === 'disconnected' && (
            <ErrorState
              title="FastAPI Backend Unreachable"
              message={`${health.error} Ensure uvicorn is running on ${API_BASE_URL} and CORS allows this origin.`}
              onRetry={refreshHealth}
            />
          )}

          {isConnected && health.data && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded-lg border border-slate-200/80 bg-[#F5F7FA] p-4">
                <p className="text-xs font-medium text-slate-500">Service & Version</p>
                <p className="mt-1 text-sm font-semibold text-[#142C45]">
                  {health.data.service} v{health.data.version}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Environment: {health.data.environment}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-[#F5F7FA] p-4">
                <p className="text-xs font-medium text-slate-500">Current Build Phase</p>
                <p className="mt-1 text-sm font-semibold text-[#142C45]">
                  {health.data.phase}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Last checked:{' '}
                  {health.lastChecked
                    ? new Date(health.lastChecked).toLocaleTimeString()
                    : 'Just now'}
                </p>
              </div>
              <div className="rounded-lg border border-slate-200/80 bg-[#F5F7FA] p-4">
                <p className="text-xs font-medium text-slate-500">Subsystems</p>
                <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                  {Object.entries(health.data.engines || {}).map(([name, state]) => (
                    <li key={name} className="flex items-center justify-between gap-2">
                      <span className="font-medium">{name}</span>
                      <span className="inline-flex items-center gap-1 text-[#218C83]">
                        <CheckCircle2 className="h-3 w-3" />
                        {state}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Saved Projects in Local Storage */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-semibold text-[#142C45]">
              Saved Client Projects (Local Storage)
            </h3>
            <p className="text-xs text-slate-500">
              Select an active project to inspect across all clarification views.
            </p>
          </div>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={() => navigate('/projects/new')}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#4169E1] hover:underline"
            >
              Add another project
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderPlus}
            title="No projects saved yet"
            description="Create your first project by pasting raw client messages and developer assumptions. All project data stays in your browser's Local Storage."
            actionLabel="Create New Project"
            onAction={() => navigate('/projects/new')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                isActive={project.id === activeProjectId}
                onSelect={setActiveProjectId}
                onOpenAnalysis={handleOpenWorkspace}
                onDelete={deleteProject}
              />
            ))}
          </div>
        )}
      </section>

      {/* 8-Page Architecture Map */}
      <section className="rounded-xl border border-slate-200/80 bg-white p-6 shadow-xs">
        <h3 className="text-base font-semibold text-[#142C45]">
          Scopeora Workflow Modules
        </h3>
        <p className="mt-1 text-xs text-slate-500">
          Navigate across all eight clarification stages from initial intake to final sign-off.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {NAV_ITEMS.map((item, idx) => (
            <button
              key={item.path}
              type="button"
              onClick={() => navigate(item.path)}
              className="group flex cursor-pointer flex-col justify-between rounded-xl border border-slate-200/80 bg-[#F5F7FA] p-4 text-left transition-all hover:border-[#218C83]/50 hover:bg-white hover:shadow-xs"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#4169E1]">
                    0{idx + 1}
                  </span>
                  <StatusBadge variant={item.phase === 'Live' ? 'teal' : 'neutral'}>
                    {item.phase}
                  </StatusBadge>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#142C45] group-hover:text-[#218C83]">
                  {item.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {item.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
