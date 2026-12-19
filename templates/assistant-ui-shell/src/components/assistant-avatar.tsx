import { cn } from '../host/utils/cn'

/** Avatar genérico — troque por ilustração ou foto da marca. */
export function AssistantAvatar({ size, className }: { size: 40 | 44; className?: string }) {
  return (
    <span
      className={cn(
        'relative flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-slate-700 to-slate-900 p-[2px]',
        className
      )}
      style={{ width: size, height: size }}
      aria-hidden
    >
      <span className="flex h-full w-full items-center justify-center rounded-full border-2 border-white bg-slate-50 text-sm font-semibold text-slate-800">
        AI
      </span>
    </span>
  )
}
