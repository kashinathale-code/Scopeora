const VARIANT_STYLES = {
  success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  warning: 'bg-amber-50 text-amber-700 border-amber-200',
  danger: 'bg-rose-50 text-rose-700 border-rose-200',
  info: 'bg-blue-50 text-[#4169E1] border-blue-200',
  teal: 'bg-teal-50 text-[#218C83] border-teal-200',
  navy: 'bg-[#142C45]/10 text-[#142C45] border-[#142C45]/20',
  neutral: 'bg-slate-100 text-slate-600 border-slate-200',
}

const DOT_STYLES = {
  success: 'bg-emerald-500',
  warning: 'bg-amber-500',
  danger: 'bg-rose-500',
  info: 'bg-[#4169E1]',
  teal: 'bg-[#218C83]',
  navy: 'bg-[#142C45]',
  neutral: 'bg-slate-400',
}

export function StatusBadge({
  children,
  variant = 'neutral',
  dot = false,
  pulse = false,
  className = '',
}) {
  const styles = VARIANT_STYLES[variant] || VARIANT_STYLES.neutral
  const dotColor = DOT_STYLES[variant] || DOT_STYLES.neutral

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium tracking-tight ${styles} ${className}`}
    >
      {dot && (
        <span className="relative flex h-2 w-2">
          {pulse && (
            <span
              className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${dotColor}`}
            />
          )}
          <span className={`relative inline-flex h-2 w-2 rounded-full ${dotColor}`} />
        </span>
      )}
      {children}
    </span>
  )
}
