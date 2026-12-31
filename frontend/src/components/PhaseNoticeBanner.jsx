import { useState } from 'react'
import { CheckCircle2, Info, Server, Terminal } from 'lucide-react'
import { probeV1Endpoint } from '../services/api'
import { StatusBadge } from './StatusBadge'

export function PhaseNoticeBanner({
  title,
  description,
  endpoint,
  buildPayload,
}) {
  const [probeState, setProbeState] = useState({
    loading: false,
    result: null,
  })

  async function handleVerifyContract() {
    if (!endpoint) return
    setProbeState({ loading: true, result: null })
    const payload = buildPayload ? buildPayload() : {}
    const result = await probeV1Endpoint(endpoint, payload)
    setProbeState({ loading: false, result })
  }

  return (
    <div className="rounded-xl border border-[#4169E1]/20 bg-white p-5 shadow-xs">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#4169E1]/10 text-[#4169E1]">
            <Info className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold text-[#142C45]">{title}</h2>
              <StatusBadge variant="info">Phase 1 Skeleton</StatusBadge>
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">
              {description}
            </p>
          </div>
        </div>

        {endpoint && (
          <button
            type="button"
            disabled={probeState.loading}
            onClick={handleVerifyContract}
            className="inline-flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-[#F5F7FA] px-3.5 py-2 text-xs font-semibold text-[#142C45] transition-colors hover:bg-slate-200/70 disabled:opacity-60"
          >
            <Server className="h-3.5 w-3.5 text-[#218C83]" />
            {probeState.loading ? 'Testing Endpoint...' : `Verify POST ${endpoint}`}
          </button>
        )}
      </div>

      {probeState.result && (
        <div className="mt-4 rounded-lg border border-slate-200 bg-[#F5F7FA] p-3.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#142C45]">
              {probeState.result.reachable ? (
                <CheckCircle2 className="h-4 w-4 text-[#218C83]" />
              ) : (
                <Terminal className="h-4 w-4 text-rose-600" />
              )}
              {probeState.result.reachable
                ? `Endpoint Reachable (HTTP ${probeState.result.httpStatus})`
                : 'Backend Unreachable'}
            </span>
            <StatusBadge
              variant={probeState.result.reachable ? 'teal' : 'danger'}
            >
              {probeState.result.data?.status || 'network_error'}
            </StatusBadge>
          </div>
          <p className="mt-1.5 text-slate-600">
            {probeState.result.data?.detail}
          </p>
        </div>
      )}
    </div>
  )
}
