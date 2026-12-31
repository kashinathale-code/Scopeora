import { Gauge, RefreshCw, ShieldAlert } from 'lucide-react'
import { StatusBadge } from './StatusBadge'

export function HoursAtRiskMeter({
  riskSummary,
  loading = false,
  onRecalculate,
}) {
  const totalRisk = riskSummary?.total_hours_at_risk ?? 0
  const mitigated = riskSummary?.resolved_hours_mitigated ?? 0
  const totalBaseline = totalRisk + mitigated
  const openRatio = totalBaseline > 0 ? Math.round((totalRisk / totalBaseline) * 100) : 0
  const counts = riskSummary?.priority_counts || { high: 0, medium: 0, low: 0 }

  const severityVariant =
    totalRisk >= 20 ? 'danger' : totalRisk >= 8 ? 'warning' : 'teal'

  return (
    <section className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#142C45] text-[#218C83]">
            <Gauge className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">
                Hours-at-Risk Meter
              </h3>
              <StatusBadge variant={severityVariant} dot pulse={loading}>
                {loading
                  ? 'Recalculating...'
                  : riskSummary
                    ? `${riskSummary.open_decisions_count} Open Decision(s)`
                    : 'Not Calculated'}
              </StatusBadge>
            </div>
            <div className="mt-1 flex flex-wrap items-baseline gap-3">
              <span className="text-3xl font-bold tracking-tight text-[#142C45]">
                {riskSummary ? `${totalRisk.toFixed(1)} hrs` : '-- hrs'}
              </span>
              {riskSummary && (
                <span className="text-xs text-slate-500">
                  {mitigated.toFixed(1)} hrs mitigated via {riskSummary.resolved_decisions_count}{' '}
                  approved decision(s)
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge variant="danger">High: {counts.high}</StatusBadge>
          <StatusBadge variant="warning">Medium: {counts.medium}</StatusBadge>
          <StatusBadge variant="info">Low: {counts.low}</StatusBadge>
          {onRecalculate && (
            <button
              type="button"
              disabled={loading}
              onClick={onRecalculate}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3 py-1.5 text-xs font-semibold text-[#142C45] transition-colors hover:bg-slate-200/70 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Recalculate
            </button>
          )}
        </div>
      </div>

      {/* Proportional Exposure Bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
          <span className="inline-flex items-center gap-1">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
            Open Rework Exposure ({openRatio}% of identified risk)
          </span>
          <span>Excludes approved answers; includes unanswered, skipped & pending review</span>
        </div>
        <div className="mt-1.5 h-2.5 w-full overflow-hidden rounded-full bg-emerald-100">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              totalRisk >= 20
                ? 'bg-rose-500'
                : totalRisk >= 8
                  ? 'bg-amber-500'
                  : 'bg-[#218C83]'
            }`}
            style={{ width: `${riskSummary ? openRatio : 0}%` }}
          />
        </div>
      </div>
    </section>
  )
}
