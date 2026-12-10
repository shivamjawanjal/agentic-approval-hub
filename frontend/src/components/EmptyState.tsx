import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="panel flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      <span className="grid size-11 place-items-center rounded-full border border-line bg-panel-2 text-faint">
        <Icon className="size-5" />
      </span>
      <h3 className="mt-1 text-sm font-semibold text-ink">{title}</h3>
      <p className="max-w-sm text-[12.5px] leading-relaxed text-muted">{description}</p>
      {action}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-reject/30 bg-reject/10 px-3.5 py-2.5 text-[12.5px] text-reject">
      <span className="min-w-0 flex-1">{message}</span>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="focus-ring rounded border border-reject/40 px-2 py-1 text-[11px] font-semibold transition hover:bg-reject/20"
        >
          Retry
        </button>
      ) : null}
    </div>
  );
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="panel h-[8.5rem] animate-pulse bg-panel-2/40" />
      ))}
    </div>
  );
}
