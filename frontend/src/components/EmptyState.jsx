export function EmptyState({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryActionLabel,
  onSecondaryAction,
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center shadow-xs">
      {Icon && (
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#218C83]/10 text-[#218C83]">
          <Icon className="h-6 w-6" />
        </div>
      )}
      <h3 className="mt-4 text-base font-semibold text-[#142C45]">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-500">
        {description}
      </p>
      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="cursor-pointer rounded-lg bg-[#218C83] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#1a736b]"
            >
              {actionLabel}
            </button>
          )}
          {secondaryActionLabel && onSecondaryAction && (
            <button
              type="button"
              onClick={onSecondaryAction}
              className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-[#142C45] transition-colors hover:bg-slate-50"
            >
              {secondaryActionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
