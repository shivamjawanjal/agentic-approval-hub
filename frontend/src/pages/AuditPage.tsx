import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { History, RefreshCw, ShieldAlert, ShieldCheck } from "lucide-react";
import type { AuditEntry, ChainStatus, Pagination } from "../lib/types";
import { ApiError, fetchAuditLogs } from "../lib/api";
import { clockTime, shortId, truncate } from "../lib/format";
import { navigate } from "../lib/router";
import { CopyHash } from "../components/AuditTimeline";
import { EmptyState, ErrorBanner, SkeletonList } from "../components/EmptyState";
import { Pager } from "../components/Pager";

const EVENT_FILTERS = [
  { value: "", label: "All events" },
  { value: "CREATED", label: "Created" },
  { value: "SUMMARIZED", label: "Summarised" },
  { value: "NOTIFIED", label: "Notified" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "COMPLETED", label: "Completed" },
  { value: "AGENT_REGISTERED", label: "Agent" },
];

const EVENT_TONE: Record<AuditEntry["eventType"], string> = {
  CREATED: "border-info/30 bg-info/10 text-info",
  SUMMARIZED: "border-accent/30 bg-accent/10 text-accent",
  NOTIFIED: "border-info/25 bg-info/5 text-info/90",
  APPROVED: "border-approve/30 bg-approve/10 text-approve",
  REJECTED: "border-reject/30 bg-reject/10 text-reject",
  COMPLETED: "border-approve/30 bg-approve/10 text-approve",
  EXPIRED: "border-line-strong bg-panel-3 text-faint",
  AGENT_REGISTERED: "border-line-strong bg-panel-3 text-muted",
};

const messageOf = (error: unknown) =>
  error instanceof ApiError || error instanceof Error ? error.message : "Unexpected error";

function metadataSummary(entry: AuditEntry): string {
  const meta = entry.metadata;
  if (typeof meta.note === "string" && meta.note) return `“${truncate(meta.note, 90)}”`;
  if (typeof meta.engine === "string") {
    return `engine ${meta.engine}${typeof meta.riskLevel === "string" ? ` · risk ${meta.riskLevel}` : ""}`;
  }
  if (typeof meta.messageId === "string") return `telegram message #${meta.messageId}`;
  if (typeof meta.error === "string") return `error: ${truncate(meta.error, 80)}`;
  if (typeof meta.name === "string") return `registered ${meta.name}`;
  const keys = Object.keys(meta);
  if (keys.length === 0) return "—";
  return truncate(JSON.stringify(meta), 90);
}

export function AuditPage() {
  const [eventType, setEventType] = useState("");
  const [page, setPage] = useState(1);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [chain, setChain] = useState<ChainStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      else setRefreshing(true);
      try {
        const response = await fetchAuditLogs({ page, limit: 25, eventType: eventType || undefined });
        setEntries(response.data);
        setPagination(response.pagination);
        setChain(response.chain);
        setError(null);
      } catch (requestError) {
        setError(messageOf(requestError));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [page, eventType],
  );

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-faint">
            <History className="size-3.5" />
            Append-only ledger
          </div>
          <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">Audit trail</h1>
          <p className="mt-1 max-w-xl text-[13px] leading-relaxed text-muted">
            Every state change is hash-chained to the previous entry. Rows cannot be updated or deleted — not even with
            raw SQL.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load(true)}
          className="focus-ring inline-flex items-center gap-1.5 self-start rounded-lg border border-line bg-panel-2 px-3 py-1.5 text-[12px] font-medium text-muted transition hover:text-ink sm:self-auto"
        >
          <RefreshCw className={`size-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Verify chain
        </button>
      </section>

      {chain && (
        <div
          className={`flex flex-wrap items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12px] ${
            chain.valid
              ? "border-approve/30 bg-approve/[0.07] text-approve"
              : "border-reject/35 bg-reject/10 text-reject"
          }`}
        >
          {chain.valid ? <ShieldCheck className="size-4" /> : <ShieldAlert className="size-4" />}
          <span className="font-semibold">{chain.valid ? "Chain verified" : "Chain integrity failure"}</span>
          <span className="text-[11.5px] opacity-80">
            {chain.valid
              ? `${chain.checked} entries linked by SHA-256`
              : `broken at entry #${chain.brokenAtId ?? "unknown"} — investigate immediately`}
          </span>
          {chain.head ? <span className="mono ml-auto text-[10px] opacity-70">head {shortId(chain.head)}</span> : null}
        </div>
      )}

      <section className="panel p-3">
        <div className="scroll-x flex gap-1 px-1">
          {EVENT_FILTERS.map((filter) => {
            const active = eventType === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                onClick={() => {
                  setEventType(filter.value);
                  setPage(1);
                }}
                className={`focus-ring shrink-0 rounded-lg px-3 py-1.5 text-[12px] font-medium transition ${
                  active
                    ? "bg-accent/15 text-accent shadow-[inset_0_0_0_1px_rgba(245,181,63,0.3)]"
                    : "text-muted hover:bg-panel-2 hover:text-ink"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </section>

      {error && <ErrorBanner message={error} onRetry={() => void load()} />}

      {loading && entries.length === 0 ? (
        <SkeletonList count={5} />
      ) : entries.length === 0 ? (
        <EmptyState
          icon={History}
          title="No audit entries"
          description="Entries appear as soon as agents submit events or a human records a decision."
        />
      ) : (
        <>
          <div className="panel hidden overflow-hidden md:block">
            <table className="w-full border-collapse text-left text-[12px]">
              <thead>
                <tr className="border-b border-line text-[10.5px] uppercase tracking-wider text-faint">
                  <th className="px-3 py-2.5 font-medium">Time</th>
                  <th className="px-3 py-2.5 font-medium">Event</th>
                  <th className="px-3 py-2.5 font-medium">Actor</th>
                  <th className="px-3 py-2.5 font-medium">Detail</th>
                  <th className="px-3 py-2.5 font-medium">Task</th>
                  <th className="px-3 py-2.5 font-medium">Hash</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence initial={false}>
                  {entries.map((entry) => (
                    <motion.tr
                      key={entry.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="border-b border-line/60 last:border-0 hover:bg-panel-2/50"
                    >
                      <td className="whitespace-nowrap px-3 py-2.5 text-faint">{clockTime(entry.timestamp)}</td>
                      <td className="px-3 py-2.5">
                        <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${EVENT_TONE[entry.eventType]}`}>
                          {entry.eventType}
                        </span>
                      </td>
                      <td className="max-w-[180px] truncate px-3 py-2.5 text-muted" title={entry.actor}>
                        {entry.actor}
                      </td>
                      <td className="max-w-[260px] truncate px-3 py-2.5 text-muted" title={metadataSummary(entry)}>
                        {metadataSummary(entry)}
                      </td>
                      <td className="px-3 py-2.5">
                        {entry.taskId ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/tasks/${entry.taskId}`)}
                            className="focus-ring mono rounded text-[10.5px] text-info/90 transition hover:text-info"
                            title={entry.taskId}
                          >
                            {shortId(entry.taskId)}
                          </button>
                        ) : (
                          <span className="text-faint">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <CopyHash hash={entry.entryHash} />
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>

          <div className="space-y-2.5 md:hidden">
            {entries.map((entry) => (
              <article key={entry.id} className="panel p-3">
                <div className="flex items-center gap-2">
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${EVENT_TONE[entry.eventType]}`}>
                    {entry.eventType}
                  </span>
                  <span className="ml-auto text-[10.5px] text-faint">{clockTime(entry.timestamp)}</span>
                </div>
                <p className="mt-1.5 truncate text-[12px] text-muted">{metadataSummary(entry)}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] text-faint">
                  <span className="truncate">{entry.actor}</span>
                  {entry.taskId ? (
                    <button
                      type="button"
                      onClick={() => navigate(`/tasks/${entry.taskId}`)}
                      className="focus-ring mono text-info/90"
                    >
                      {shortId(entry.taskId)}
                    </button>
                  ) : null}
                  <span className="ml-auto">
                    <CopyHash hash={entry.entryHash} />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {pagination && <Pager pagination={pagination} onPage={setPage} />}
    </div>
  );
}
