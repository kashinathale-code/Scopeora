export function MetricCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = 'teal',
  badge,
}) {
  const accentMap = {
    teal: 'bg-[#218C83]/10 text-[#218C83]',
    blue: 'bg-[#4169E1]/10 text-[#4169E1]',
    navy: 'bg-[#142C45]/10 text-[#142C45]',
    amber: 'bg-amber-50 text-amber-600',
    rose: 'bg-rose-50 text-rose-600',
  }

  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#142C45]">
            {value}
          </p>
        </div>
        {Icon && (
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
              accentMap[accent] || accentMap.teal
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(subtext || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          {subtext && <p className="text-xs text-slate-500">{subtext}</p>}
          {badge && <div>{badge}</div>}
        </div>
      )}
    </div>
  )
}
