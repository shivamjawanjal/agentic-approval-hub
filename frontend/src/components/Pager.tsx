import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Pagination } from "../lib/types";

export function Pager({
  pagination,
  onPage,
}: {
  pagination: Pagination;
  onPage: (page: number) => void;
}) {
  if (pagination.total === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-muted">
      <span>
        Page <span className="text-ink">{pagination.page}</span> of {pagination.totalPages} · {pagination.total} total
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!pagination.hasPrev}
          onClick={() => onPage(pagination.page - 1)}
          className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 font-medium transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronLeft className="size-3.5" />
          Prev
        </button>
        <button
          type="button"
          disabled={!pagination.hasNext}
          onClick={() => onPage(pagination.page + 1)}
          className="focus-ring inline-flex items-center gap-1 rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 font-medium transition hover:border-line-strong hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          Next
          <ChevronRight className="size-3.5" />
        </button>
      </div>
    </div>
  );
}
