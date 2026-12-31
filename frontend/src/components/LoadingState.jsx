import { Loader2 } from 'lucide-react'

export function LoadingState({
  title = 'Loading workspace...',
  description = 'Checking backend connectivity and local project state.',
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-xs">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#4169E1]/10 text-[#4169E1]">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-[#142C45]">{title}</h3>
      <p className="mt-1 max-w-md text-sm text-slate-500">{description}</p>
    </div>
  )
}
